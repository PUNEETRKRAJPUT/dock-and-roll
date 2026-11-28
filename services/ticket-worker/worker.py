"""ticket-worker: takes ticket jobs from a Redis list, writes a PDF ticket with a QR code for each
passenger, then "sends" the message. The message vendor (ChitthiHub) is a fake: sending is a log line.

It has no port. A health check reads the heartbeat file instead (see healthcheck.py).
"""

import json
import os
import signal
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import qrcode
import redis
from reportlab.lib.pagesizes import A6
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas

SERVICE = "ticket-worker"
QUEUE = "tickets:queue"
# How long one wait on the queue lasts. A stop request is noticed at the end of a wait, so this
# is also the longest an idle worker takes to react to SIGTERM.
POP_TIMEOUT_S = 2
PROMISE = "Seat pakki, ya paisa wapas."

stop_signal = None


def log(level, msg, **fields):
    record = {
        "time": datetime.now(timezone.utc).isoformat(timespec="milliseconds"),
        "level": level,
        "service": SERVICE,
        "msg": msg,
    }
    record.update(fields)
    # flush: without it Python holds lines back when stdout is not a terminal.
    print(json.dumps(record), flush=True)


def request_stop(signum, _frame):
    # Only remember the request. The loop finishes the ticket in hand and then stops.
    global stop_signal
    stop_signal = signal.Signals(signum).name


def local_time(utc_text):
    """A UTC instant from the job, shown in the time zone of this process (the TZ variable).

    No zone is written here on purpose: the worker prints whatever its environment says.
    """
    instant = datetime.fromisoformat(utc_text.replace("Z", "+00:00"))
    return instant.astimezone().strftime("%d %b %Y, %H:%M %Z")


def masked(phone):
    phone = str(phone)
    return "x" * max(len(phone) - 4, 0) + phone[-4:]


def draw_qr(page, text, left, bottom, size):
    code = qrcode.QRCode(border=2)
    code.add_data(text)
    code.make(fit=True)
    rows = code.get_matrix()
    cell = size / len(rows)
    for row_number, row in enumerate(rows):
        for column_number, dark in enumerate(row):
            if dark:
                page.rect(left + column_number * cell, bottom + size - (row_number + 1) * cell,
                          cell, cell, stroke=0, fill=1)


def write_ticket(job, output_dir):
    """One PDF per booking, one page and one QR code per passenger.

    Returns the file and the departure time as it was printed.
    """
    booking_id = job["booking_id"]
    seats = int(job.get("seats", 1))
    departs = local_time(job["departs_at"])
    final = Path(output_dir) / f"{booking_id}.pdf"
    # Written under another name first, so a ticket that exists is always a whole ticket.
    part = Path(output_dir) / f"{booking_id}.pdf.part"
    width, height = A6
    page = canvas.Canvas(str(part), pagesize=A6)
    page.setTitle(f"SeatPakki ticket {booking_id}")
    for seat in range(1, seats + 1):
        page.setFont("Helvetica-Bold", 16)
        page.drawString(10 * mm, height - 16 * mm, "SeatPakki")
        page.setFont("Helvetica", 8)
        page.drawString(10 * mm, height - 21 * mm, PROMISE)
        page.setFont("Helvetica-Bold", 12)
        page.drawString(10 * mm, height - 33 * mm, f"{job['from']} to {job['to']}")
        page.setFont("Helvetica", 9)
        lines = [
            f"Departs: {departs}",
            f"Operator: {job.get('operator', '')} ({job.get('mode', '')})",
            f"Trip: {job['trip_id']}   Class: {job['class']}",
            f"Passenger: {job['passenger']}",
            f"Seat {seat} of {seats}   Booking: {booking_id}",
            f"Paid: Rs {job.get('fare_total', 0)}",
        ]
        for number, line in enumerate(lines):
            page.drawString(10 * mm, height - (41 + 5 * number) * mm, line)
        draw_qr(page, f"SEATPAKKI|{booking_id}|{seat}/{seats}|{job['trip_id']}|{job['departs_at']}",
                (width - 45 * mm) / 2, 12 * mm, 45 * mm)
        page.showPage()
    page.save()
    os.replace(part, final)
    return final, departs


def handle(job_text, output_dir, send_delay_s):
    try:
        job = json.loads(job_text)
        ticket, departs = write_ticket(job, output_dir)
    except (ValueError, KeyError, TypeError, OSError) as error:
        # A job that cannot be read or written is dropped, loudly: the booking has no ticket.
        log("error", "ticket not made", error=f"{type(error).__name__}: {error}", job=job_text[:200])
        return
    log("info", "ticket written", booking_id=job["booking_id"], file=str(ticket),
        pages=int(job.get("seats", 1)), departs=departs)
    time.sleep(send_delay_s)  # the vendor's API is not instant
    log("info", "message sent", booking_id=job["booking_id"], vendor="ChitthiHub (fake)",
        to=masked(job.get("phone", "")),
        text=f"SeatPakki ticket {job['booking_id']}: {job['from']} to {job['to']}, {departs}. {PROMISE}")


def main():
    redis_url = os.environ.get("REDIS_URL", "")
    output_dir = os.environ.get("OUTPUT_DIR", "./tickets")
    heartbeat_file = os.environ.get("HEARTBEAT_FILE", "/tmp/ticket-worker.heartbeat")
    if not redis_url:
        log("fatal", "REDIS_URL is not set: there is no queue to read")
        return 1
    try:
        send_delay_s = int(os.environ.get("SEND_DELAY_MS", "500")) / 1000
        os.makedirs(output_dir, exist_ok=True)
        if not os.access(output_dir, os.W_OK):
            raise PermissionError(f"this process may not write to {output_dir}")
        queue = redis.Redis.from_url(redis_url, decode_responses=True, socket_connect_timeout=3,
                                     socket_timeout=POP_TIMEOUT_S + 3)
        queue.ping()
    except (ValueError, OSError, redis.RedisError) as error:
        log("fatal", "cannot start", error=f"{type(error).__name__}: {error}")
        return 1

    signal.signal(signal.SIGTERM, request_stop)
    signal.signal(signal.SIGINT, request_stop)
    log("info", "ticket-worker ready", queue=QUEUE, output_dir=output_dir, heartbeat_file=heartbeat_file,
        time_zone=time.strftime("%Z"), version=os.environ.get("APP_VERSION", "0.1.0"))

    while stop_signal is None:
        try:
            popped = queue.brpop(QUEUE, timeout=POP_TIMEOUT_S)
        except redis.RedisError as error:
            # No heartbeat while Redis is away: the health check should notice.
            log("error", "redis is not answering", error=f"{type(error).__name__}: {error}")
            time.sleep(1)
            continue
        Path(heartbeat_file).write_text(f"{int(time.time())}\n")
        if popped is not None:
            handle(popped[1], output_dir, send_delay_s)

    log("info", "stopped cleanly", signal=stop_signal)
    return 0


if __name__ == "__main__":
    sys.exit(main())

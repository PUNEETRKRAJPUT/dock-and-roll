"""Exit 0 if ticket-worker wrote its heartbeat lately, 1 if the heartbeat is old or missing.

The worker has no port, so this is how something outside it can tell that it is still working.
It uses the standard library only.
"""

import os
import sys
import time

path = os.environ.get("HEARTBEAT_FILE", "/tmp/ticket-worker.heartbeat")
max_age_s = float(os.environ.get("HEARTBEAT_MAX_AGE_S", "15"))

try:
    age_s = time.time() - os.path.getmtime(path)
except OSError:
    print(f"unhealthy: no heartbeat file at {path}")
    sys.exit(1)

if age_s > max_age_s:
    print(f"unhealthy: last heartbeat {age_s:.0f} s ago (limit {max_age_s:.0f} s)")
    sys.exit(1)

print(f"healthy: last heartbeat {age_s:.0f} s ago")
sys.exit(0)

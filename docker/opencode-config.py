import json
import os
from pathlib import Path
import stat
import subprocess
import sys
import tempfile


def read_config(path):
    try:
        fd = os.open(path, os.O_RDONLY | os.O_NONBLOCK)
    except FileNotFoundError:
        return None
    with os.fdopen(fd, "rb") as file:
        if not stat.S_ISREG(os.fstat(file.fileno()).st_mode):
            raise SystemExit("OpenCode configuration must be a regular file")
        return file.read().decode("utf-8")


def replace_config(path, expected, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(
        dir=path.parent, prefix=f".{path.name}.", delete=False,
    ) as file:
        temporary = Path(file.name)
        try:
            file.write(data.encode("utf-8"))
            file.flush()
            if read_config(path) != expected:
                raise SystemExit("OpenCode configuration changed while saving; reopen the action")
            if expected is not None:
                subprocess.run(
                    ["/usr/bin/cp", "--attributes-only", "--preserve=mode,xattr",
                     "--", path, temporary],
                    check=True,
                )
            os.fsync(file.fileno())
            temporary.replace(path)
        finally:
            temporary.unlink(missing_ok=True)
    directory = os.open(path.parent, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(directory)
    finally:
        os.close(directory)


operation, filename = sys.argv[1:]
path = Path(filename).resolve()
if operation == "read":
    print(json.dumps(read_config(path)))
elif operation == "replace":
    expected, data = json.load(sys.stdin)
    replace_config(path, expected, data)
else:
    raise SystemExit("Unknown OpenCode configuration operation")

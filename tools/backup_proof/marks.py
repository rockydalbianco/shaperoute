"""Which files and folders of the app's documents carry iOS's «not in the
backup» mark: read from the Mac, on the simulator's own folder.
    python3 marks.py <the app's data container>"""
import os, subprocess, sys
root = os.path.join(sys.argv[1], "Documents")
MARK = "com.apple.metadata:com_apple_backup_excludeItem"
marked, plain = [], []
for here, folders, files in os.walk(root):
    for name in ["", *files]:
        path = os.path.join(here, name) if name else here
        names = subprocess.run(["xattr", path], capture_output=True, text=True).stdout.split("\n")
        (marked if MARK in names else plain).append(os.path.relpath(path, root) + ("" if name else "/"))
inside = lambda p: any(p != m and p.startswith(m) for m in marked if m.endswith("/"))
print("marked:           ", sorted(marked))
print("out with a folder:", sorted(p for p in plain if inside(p)))
print("in the backup:    ", sorted(p for p in plain if not inside(p)))

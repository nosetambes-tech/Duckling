# Prueba de humo de los motores compilados para el servidor de GitHub
import subprocess, sys
def run(cmd, lines, want):
    out = subprocess.run(cmd, input="\n".join(lines) + "\n", capture_output=True, text=True, timeout=240)
    print(out.stdout[-1500:], out.stderr[-1500:])
    assert want(out.stdout), "respuesta inesperada de " + cmd[0]
if sys.argv[1] == "wildbg":
    pos = [0] * 26
    for p, n in [(24, 2), (13, 5), (8, 3), (6, 5)]:
        pos[p], pos[25 - p] = n, -n
    # salida inicial 3-1: la jugada clásica es 8/5 6/5
    run([sys.argv[2]], [" ".join(map(str, pos)) + " 3 1"], lambda o: o.split()[5] == "2")
else:
    run([sys.argv[2], "gtp", "-model", sys.argv[3], "-config", "motores/go.cfg"],
        ["boardsize 9", "komi 7.5", "clear_board", "play B E5", "kata-raw-nn 0", "7 genmove W", "quit"], lambda o: "=7 " in o and "whiteWin " in o)

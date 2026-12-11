"""Saves what tools/trailer.js sends it (frames and the soundtrack) into a folder: python tools/trailer_server.py <folder>
Then: ffmpeg -framerate 30 -i <folder>/f%04d.jpg -i <folder>/music.wav -c:v libx264 -pix_fmt yuv420p -crf 19 -af afade=t=out:st=30.5:d=2 -c:a aac -b:a 192k -shortest -movflags +faststart trailer.mp4
"""
import http.server, os, re, sys
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
class H(http.server.BaseHTTPRequestHandler):
    def cors(self):
        for k, v in (("Origin", "http://localhost:8250"), ("Headers", "*"), ("Private-Network", "true")): self.send_header("Access-Control-Allow-" + k, v)
        self.end_headers()
    def do_OPTIONS(self): self.send_response(204); self.cors()
    def do_POST(self):
        name = self.path.strip("/")
        body = self.rfile.read(int(self.headers["Content-Length"]))
        if re.fullmatch(r"[a-z0-9-]+\.(jpg|wav|png)", name): open(os.path.join(OUT, name), "wb").write(body)
        self.send_response(200); self.cors()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(("127.0.0.1", 8252), H).serve_forever()

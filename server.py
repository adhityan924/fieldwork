from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import logging
from threading import Lock

from study import ROOT, experiment, load

ADDRESS = '127.0.0.1:3029'
FILES = {'/':('index.html','text/html; charset=utf-8'),'/app.js':('app.js','text/javascript'),
         '/style.css':('style.css','text/css'),'/geist.woff2':('geist.woff2','font/woff2'),
         '/mark.svg':('mark.svg','image/svg+xml')}


class Handler(BaseHTTPRequestHandler):
    timeout = 12
    lock = Lock()

    def log_message(self,*args):
        pass

    def send(self,status,data,mime='application/json'):
        body = data if isinstance(data,bytes) else json.dumps(data,allow_nan=False).encode()
        self.send_response(status)
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(len(body)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        self.end_headers()
        self.wfile.write(body)

    def dispatch(self):
        site = self.headers.get('Sec-Fetch-Site', 'none')
        launch = (self.command == 'GET' and self.path == '/' and site == 'same-site'
                  and self.headers.get('Sec-Fetch-Mode') == 'navigate'
                  and self.headers.get('Sec-Fetch-Dest') == 'document'
                  and self.headers.get('Sec-Fetch-User') == '?1'
                  and self.headers.get('Referer') == 'http://127.0.0.1:3034/')
        if (self.headers.get('Host') != ADDRESS
                or self.headers.get('Origin', 'http://' + ADDRESS) != 'http://' + ADDRESS
                or (site not in ('none', 'same-origin') and not launch)):
            return self.send(403,dict(error='Use the local Fieldwork address.'))
        if self.command=='GET' and self.path in FILES:
            name,mime = FILES[self.path]
            return self.send(200,(ROOT/'web'/name).read_bytes(),mime)
        if self.command!='POST' or self.path!='/api/experiment':
            return self.send(404,dict(error='Unknown endpoint.'))
        size = self.headers.get('Content-Length','')
        if (not size.isdecimal() or len(size)>4 or int(size)>2048 or self.headers.get('Transfer-Encoding')
                or self.headers.get_content_type()!='application/json'):
            return self.send(400,dict(error='Send a short JSON object.'))
        try:
            body = json.loads(self.rfile.read(int(size)))
        except (ValueError,RecursionError):
            body = None
        if type(body)!=dict or body.keys()!={'lead','objective'}:
            return self.send(400,dict(error='Provide a lead and an objective.'))
        if not self.lock.acquire(blocking=False):
            return self.send(429,dict(error='Another analysis is running. Retry shortly.'))
        try:
            result = experiment(self.server.rows,**body)
        finally:
            self.lock.release()
        self.send(200,result)

    def do_GET(self):
        try:
            self.dispatch()
        except ValueError as exc:
            self.send(422,dict(error=str(exc)))
        except (BrokenPipeError,ConnectionResetError,TimeoutError):
            self.close_connection=True
        except Exception:
            logging.exception('Analysis failed')
            self.send(503,dict(error='The calculation failed. Check the local server and retry.'))

    do_POST = do_GET


if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',3029),Handler) as server:
        server.rows = load()
        print('Fieldwork ready at http://'+ADDRESS,flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

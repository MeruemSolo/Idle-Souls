#!/usr/bin/env python3
"""Dev server for Idle Souls — serves web/ with no-cache headers."""
import http.server
import functools

PORT = 8000
DIRECTORY = 'web'


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

    def log_message(self, fmt, *args):  # quieter logs
        pass


if __name__ == '__main__':
    handler = functools.partial(NoCacheHandler, directory=DIRECTORY)
    with http.server.ThreadingHTTPServer(('0.0.0.0', PORT), handler) as httpd:
        print(f'Serving {DIRECTORY}/ on http://0.0.0.0:{PORT} (no-cache)')
        httpd.serve_forever()

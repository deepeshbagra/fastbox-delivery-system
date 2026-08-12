#!/usr/bin/env python3
"""
FastBox Delivery System - Local HTTP Server & API Bridge
Serves web frontend and bridges requests to Python simulation modules.
"""

import http.server
import socketserver
import json
import os
import sys

# Ensure src is in python path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'src'))

from utils import load_json, normalize_data
from assignment import assign_packages
from simulation import simulate_deliveries
from report_generator import generate_report

PORT = 8000
PUBLIC_DIR = os.path.join(os.path.dirname(__file__), 'public')
DATA_DIR = os.path.join(os.path.dirname(__file__), 'data')


class FastBoxRequestHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=PUBLIC_DIR, **kwargs)

    def end_headers(self):
        # Dev server: never let the browser serve a stale HTML/CSS/JS file
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        super().end_headers()

    def do_GET(self):
        if self.path == '/api/scenarios':
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            
            scenarios = [f for f in os.listdir(DATA_DIR) if f.endswith('.json')]
            self.wfile.write(json.dumps(sorted(scenarios)).encode())
            return
            
        return super().do_GET()

    def do_POST(self):
        if self.path == '/api/run':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length)
            
            try:
                payload = json.loads(body)
                file_name = payload.get('scenario', 'base_case.json')
                file_path = os.path.join(DATA_DIR, file_name)
                
                if not os.path.exists(file_path):
                    self.send_error(404, "Scenario file not found")
                    return
                
                data = load_json(file_path)
                normalized = normalize_data(data)
                assignments = assign_packages(normalized)
                agent_report = simulate_deliveries(normalized, assignments)
                final_report = generate_report(agent_report)
                
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({
                    "success": True,
                    "report": final_report,
                    "assignments": assignments
                }).encode())
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({"error": str(e)}).encode())
            return

        self.send_error(404, "Endpoint not found")


def main():
    print(f"Starting FastBox Web Server on http://localhost:{PORT}")
    print(f"Serving UI from: {PUBLIC_DIR}")
    
    with socketserver.TCPServer(("", PORT), FastBoxRequestHandler) as httpd:
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nServer stopped.")


if __name__ == '__main__':
    main()

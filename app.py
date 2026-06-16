import os
import re
import time
import requests
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request
from bs4 import BeautifulSoup

app = Flask(__name__)

# Cache configuration
CACHE_FILE = "feed_cache.json"
CACHE_DURATION = 600  # 10 minutes in seconds

# Memory cache as primary, file cache as secondary
_cache = {
    "data": None,
    "last_fetched": 0
}

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def fetch_and_parse_feed(force_refresh=False):
    now = time.time()
    
    # Return cache if valid and not forced
    if not force_refresh and _cache["data"] and (now - _cache["last_fetched"] < CACHE_DURATION):
        return _cache["data"], "cached"
        
    try:
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36"
        }
        response = requests.get(FEED_URL, headers=headers, timeout=15)
        response.raise_for_status()
        
        # Parse Atom feed XML
        root = ET.fromstring(response.content)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries = root.findall('atom:entry', ns)
        parsed_updates = []
        
        for entry in entries:
            title_elem = entry.find('atom:title', ns)
            date_str = title_elem.text if title_elem is not None else "Unknown Date"
            
            updated_elem = entry.find('atom:updated', ns)
            updated_str = updated_elem.text if updated_elem is not None else ""
            
            link_elem = entry.find("atom:link[@rel='alternate']", ns)
            if link_elem is None:
                link_elem = entry.find("atom:link", ns)
            link = link_elem.attrib.get('href', '') if link_elem is not None else ''
            
            content_elem = entry.find('atom:content', ns)
            content_html = content_elem.text if content_elem is not None else ''
            
            # Parse the HTML content of the entry to extract sub-updates
            soup = BeautifulSoup(content_html, 'html.parser')
            
            current_category = "General"
            current_blocks = []
            
            def add_update(cat, blocks):
                if not blocks:
                    return
                # Convert soup tags back to string for HTML rendering
                block_html = "".join([str(b) for b in blocks])
                
                # Extract clean text for sharing/tweeting
                block_text = "".join([b.get_text() if hasattr(b, 'get_text') else str(b) for b in blocks]).strip()
                block_text = re.sub(r'\s+', ' ', block_text) # Collapse whitespace
                
                parsed_updates.append({
                    'id': f"{date_str.replace(' ', '_')}_{cat.replace(' ', '_')}_{len(parsed_updates)}",
                    'date': date_str,
                    'timestamp': updated_str,
                    'category': cat,
                    'html': block_html,
                    'text': block_text,
                    'link': link
                })

            for child in soup.children:
                # BigQuery release notes use <h3> for sub-headings like Feature, Issue, Change, Deprecation
                if child.name in ['h2', 'h3', 'h4']:
                    add_update(current_category, current_blocks)
                    current_category = child.get_text().strip()
                    current_blocks = []
                else:
                    # Collect elements and non-empty strings
                    if child.name is not None or (isinstance(child, str) and child.strip()):
                        current_blocks.append(child)
            
            # Don't forget the last block in the entry
            add_update(current_category, current_blocks)
            
        # Update cache
        _cache["data"] = parsed_updates
        _cache["last_fetched"] = now
        return parsed_updates, "fresh"
        
    except Exception as e:
        print(f"Error fetching/parsing feed: {e}")
        # Return stale cache if available, else re-raise
        if _cache["data"]:
            return _cache["data"], "stale"
        raise e

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        updates, status = fetch_and_parse_feed(force_refresh=force_refresh)
        return jsonify({
            "status": "success",
            "source": status,
            "last_updated": time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(_cache["last_fetched"])),
            "count": len(updates),
            "data": updates
        })
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

if __name__ == '__main__':
    # Run server on port 5000
    app.run(host='127.0.0.1', port=5000, debug=True)

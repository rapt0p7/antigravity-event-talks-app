# BigQuery Release Notes Tracker

A modern, responsive dashboard built with Python Flask, plain HTML, CSS, and JavaScript. It aggregates the Google Cloud BigQuery release notes feed, parses multi-part daily entries into clean cards, enables local search/filtering, and provides utilities for exporting data, copying details, and editing/tweaking updates before posting them to X / Twitter.

## 🚀 Key Features

*   **Intelligent Feed Parser**: Splits composite daily release notes (which group multiple updates) into individual, category-scoped items (`Feature`, `Issue`, `Change`, `Deprecation`, etc.) with distinctive color codes and badges.
*   **Dual Color Themes**: Built-in dark and light modes that transition smoothly and persist across sessions via `localStorage`.
*   **Dynamic Tweet Composer**: A customized composing modal with live character counting, a visual SVG radial progress ring, automatic text truncation to protect URLs, and direct integration with X/Twitter's Share Intent.
*   **Fast Client-Side Filtering**: Live search and category filters that calculate matching update quantities in real time.
*   **CSV Exporter**: Instantly exports the *currently filtered* list of releases to a formatted CSV file.
*   **Detail Copier**: A single click copies a formatted, plain-text summary (including category, date, content, and source URL) of any specific update.
*   **Performance Cache Layer**: Caches feed retrievals in memory for 10 minutes, with a manual **Refresh** button to force-retrieve the live feed on demand.

---

## 📁 Project Directory Structure

```text
bq-releases-notes/
├── app.py                  # Flask backend server & parser logic
├── templates/
│   └── index.html          # Main HTML structure & skeletons
├── static/
│   ├── css/
│   │   └── style.css       # Core stylesheet, animations, theme overrides
│   └── js/
│     └── main.js           # AJAX fetchers, SPA filter engine, Tweet composer
├── venv/                   # Python virtual environment (ignored in git)
├── .gitignore              # Configured Git exclusion definitions
└── README.md               # Project documentation
```

---

## 🛠️ Tech Stack

*   **Backend**: Python, Flask, Requests, BeautifulSoup4
*   **Frontend**: Plain HTML5, Modern Vanilla CSS (variables & transitions), Vanilla JavaScript (ES6)
*   **Integrations**: Google Cloud BQ Feeds (XML Parsing), X / Twitter Share Intent

---

## ⚙️ Installation & Running Locally

### Prerequisites
Make sure you have **Python 3.10+** and `pip` installed on your machine.

### Setup Steps

1.  **Clone or Open the Repository Folder**:
    ```powershell
    cd C:\Users\Work\Projects\agy-cli-projects\bq-releases-notes
    ```

2.  **Activate the Virtual Environment**:
    *   **PowerShell**:
        ```powershell
        .\venv\Scripts\Activate.ps1
        ```
    *   **Command Prompt / CMD**:
        ```cmd
        .\venv\Scripts\activate.bat
        ```

3.  **Install Required Dependencies**:
    ```powershell
    pip install -r requirements.txt
    ```
    *(If a requirements file is not present, you can install them manually via: `pip install flask requests beautifulsoup4`)*

4.  **Start the Server**:
    ```powershell
    python app.py
    ```

5.  **Open the Application**:
    Navigate to the following address in your web browser:
    **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 📡 API Reference

### Get Release Notes
*   **Endpoint**: `/api/releases`
*   **Method**: `GET`
*   **Parameters**:
    *   `refresh` (optional): Set to `true` to bypass the 10-minute memory cache and fetch fresh data from Google.
*   **Sample Response**:
    ```json
    {
      "status": "success",
      "source": "fresh",
      "last_updated": "2026-06-16 22:32:22",
      "count": 68,
      "data": [
        {
          "id": "June_15,_2026_Feature_0",
          "date": "June 15, 2026",
          "timestamp": "2026-06-15T00:00:00-07:00",
          "category": "Feature",
          "html": "<p>Use Gemini Cloud Assist to optimize query performance...</p>",
          "text": "Use Gemini Cloud Assist to optimize query performance...",
          "link": "https://docs.cloud.google.com/bigquery/docs/release-notes#June_15_2026"
        }
      ]
    }
    ```

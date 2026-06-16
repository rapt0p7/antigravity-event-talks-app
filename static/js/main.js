// -----------------------------------------
// BIGQUERY RELEASE NOTES TRACKER - JAVASCRIPT
// -----------------------------------------

document.addEventListener('DOMContentLoaded', () => {
    // Application State
    let state = {
        releases: [],
        filteredReleases: [],
        activeCategory: 'all',
        searchQuery: '',
        sortOrder: 'newest',
        selectedReleaseForTweet: null
    };

    // DOM Elements
    const elements = {
        refreshBtn: document.getElementById('refresh-btn'),
        lastUpdatedText: document.getElementById('last-updated-text'),
        searchInput: document.getElementById('search-input'),
        searchClearBtn: document.getElementById('search-clear-btn'),
        categoryFilters: document.getElementById('category-filters'),
        sortSelect: document.getElementById('sort-select'),
        showingCount: document.getElementById('showing-count'),
        activeFiltersContainer: document.getElementById('active-filters-container'),
        updatesList: document.getElementById('updates-list'),
        emptyState: document.getElementById('empty-state'),
        resetFiltersBtn: document.getElementById('reset-filters-btn'),
        exportCsvBtn: document.getElementById('export-csv-btn'),
        
        // Tweet Modal
        tweetModal: document.getElementById('tweet-modal'),
        closeModalBtn: document.getElementById('close-modal-btn'),
        cancelTweetBtn: document.getElementById('cancel-tweet-btn'),
        submitTweetBtn: document.getElementById('submit-tweet-btn'),
        tweetTextarea: document.getElementById('tweet-textarea'),
        charCount: document.getElementById('char-count'),
        radialBar: document.getElementById('radial-bar'),
        tweetPreviewBadge: document.getElementById('tweet-preview-badge'),
        tweetPreviewDate: document.getElementById('tweet-preview-date'),
        tweetPreviewText: document.getElementById('tweet-preview-text'),
        
        // Toast
        toastContainer: document.getElementById('toast-container'),
        
        // Theme Toggle
        themeToggleBtn: document.getElementById('theme-toggle-btn')
    };

    // Category count elements
    const countElements = {
        all: document.getElementById('count-all'),
        Feature: document.getElementById('count-feature'),
        Issue: document.getElementById('count-issue'),
        Change: document.getElementById('count-change'),
        Deprecation: document.getElementById('count-deprecation'),
        General: document.getElementById('count-general')
    };

    // Constant limit for tweet
    const MAX_TWEET_CHARS = 280;

    // -----------------------------------------
    // API ACTIONS
    // -----------------------------------------

    async function fetchReleases(forceRefresh = false) {
        setLoadingState(true);
        try {
            const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const payload = await response.json();
            
            if (payload.status === 'success') {
                state.releases = payload.data;
                
                // Update header status
                elements.lastUpdatedText.textContent = `Feed: ${payload.last_updated} (${payload.source})`;
                
                // Update counter numbers
                updateCategoryCounts();
                
                // Show notification if it was refreshed
                if (forceRefresh) {
                    showToast('Release notes updated successfully!', 'success');
                }
            } else {
                throw new Error(payload.message || 'Unknown server error');
            }
        } catch (error) {
            console.error('Failed to load release notes:', error);
            showToast(`Error: ${error.message}`, 'error');
            
            // Show error state inside container if we have no existing releases
            if (state.releases.length === 0) {
                elements.updatesList.innerHTML = `
                    <div class="empty-state-wrapper">
                        <div class="empty-icon" style="color: var(--color-issue);">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                                <circle cx="12" cy="12" r="10"></circle>
                                <line x1="12" y1="8" x2="12" y2="12"></line>
                                <line x1="12" y1="16" x2="12.01" y2="16"></line>
                            </svg>
                        </div>
                        <h3>Failed to Load Feed</h3>
                        <p>We encountered an error connecting to the Google BigQuery feed or parsing the data. Please check your internet connection and try again.</p>
                        <button id="retry-fetch-btn" class="btn btn-primary">Retry Fetch</button>
                    </div>
                `;
                document.getElementById('retry-fetch-btn')?.addEventListener('click', () => fetchReleases(true));
            }
        } finally {
            setLoadingState(false);
            renderFeed();
        }
    }

    function setLoadingState(isLoading) {
        const icon = elements.refreshBtn.querySelector('.refresh-icon');
        const text = elements.refreshBtn.querySelector('span');
        
        if (isLoading) {
            elements.refreshBtn.disabled = true;
            icon.classList.add('spinning');
            text.textContent = 'Loading...';
            
            // Display standard pulse cards
            elements.updatesList.style.display = 'flex';
            elements.emptyState.style.display = 'none';
            elements.updatesList.innerHTML = `
                <div class="skeleton-card">
                    <div class="skeleton-header">
                        <div class="skeleton-pill"></div>
                        <div class="skeleton-date"></div>
                    </div>
                    <div class="skeleton-body">
                        <div class="skeleton-line"></div>
                        <div class="skeleton-line short"></div>
                        <div class="skeleton-line"></div>
                    </div>
                </div>
                <div class="skeleton-card">
                    <div class="skeleton-header">
                        <div class="skeleton-pill"></div>
                        <div class="skeleton-date"></div>
                    </div>
                    <div class="skeleton-body">
                        <div class="skeleton-line"></div>
                        <div class="skeleton-line"></div>
                    </div>
                </div>
            `;
        } else {
            elements.refreshBtn.disabled = false;
            icon.classList.remove('spinning');
            text.textContent = 'Refresh';
        }
    }

    // -----------------------------------------
    // FILTERING, SORTING & RENDERING
    // -----------------------------------------

    function updateCategoryCounts() {
        const counts = {
            all: state.releases.length,
            Feature: 0,
            Issue: 0,
            Change: 0,
            Deprecation: 0,
            General: 0
        };

        state.releases.forEach(item => {
            if (counts.hasOwnProperty(item.category)) {
                counts[item.category]++;
            } else {
                counts.General++;
            }
        });

        // Set text counts
        Object.keys(countElements).forEach(cat => {
            if (countElements[cat]) {
                countElements[cat].textContent = counts[cat];
            }
        });
    }

    function renderFeed() {
        // 1. Filter by category
        let results = state.releases;
        if (state.activeCategory !== 'all') {
            results = results.filter(item => item.category.toLowerCase() === state.activeCategory.toLowerCase());
        }

        // 2. Filter by search text
        if (state.searchQuery.trim() !== '') {
            const query = state.searchQuery.toLowerCase();
            results = results.filter(item => 
                item.text.toLowerCase().includes(query) || 
                item.category.toLowerCase().includes(query) ||
                item.date.toLowerCase().includes(query)
            );
        }

        // 3. Sort by date
        results.sort((a, b) => {
            // Standard string comparison works fine for "YYYY-MM-DD" timestamps if present.
            // Let's fallback to comparing timestamps or parsing dates.
            const dateA = new Date(a.timestamp || a.date);
            const dateB = new Date(b.timestamp || b.date);
            
            return state.sortOrder === 'newest' ? dateB - dateA : dateA - dateB;
        });

        state.filteredReleases = results;
        elements.showingCount.textContent = `${results.length} update${results.length === 1 ? '' : 's'}`;

        // Render Active Filter Badges
        renderFilterBadges();

        // Clear list
        elements.updatesList.innerHTML = '';

        if (results.length === 0) {
            elements.updatesList.style.display = 'none';
            elements.emptyState.style.display = 'flex';
        } else {
            elements.updatesList.style.display = 'flex';
            elements.emptyState.style.display = 'none';

            results.forEach(item => {
                const card = createReleaseCard(item);
                elements.updatesList.appendChild(card);
            });
        }
    }

    function renderFilterBadges() {
        elements.activeFiltersContainer.innerHTML = '';
        
        if (state.activeCategory !== 'all') {
            const badge = document.createElement('div');
            badge.className = 'filter-badge cat-badge';
            badge.innerHTML = `
                <span>Category: <strong>${state.activeCategory}</strong></span>
                <button data-action="clear-category" title="Clear category filter">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
            `;
            badge.querySelector('button').addEventListener('click', () => {
                setCategoryFilter('all');
            });
            elements.activeFiltersContainer.appendChild(badge);
        }

        if (state.searchQuery.trim() !== '') {
            const badge = document.createElement('div');
            badge.className = 'filter-badge';
            badge.innerHTML = `
                <span>Search: "<strong>${state.searchQuery}</strong>"</span>
                <button data-action="clear-search" title="Clear search">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
            `;
            badge.querySelector('button').addEventListener('click', () => {
                elements.searchInput.value = '';
                state.searchQuery = '';
                elements.searchClearBtn.style.display = 'none';
                renderFeed();
            });
            elements.activeFiltersContainer.appendChild(badge);
        }
    }

    function setCategoryFilter(category) {
        state.activeCategory = category;
        
        // Update sidebar visual active state
        document.querySelectorAll('.cat-filter').forEach(btn => {
            if (btn.dataset.category.toLowerCase() === category.toLowerCase()) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        renderFeed();
    }

    function createReleaseCard(item) {
        const card = document.createElement('article');
        card.className = 'release-card';
        card.id = `card-${item.id}`;

        const catClass = item.category.toLowerCase();
        
        card.innerHTML = `
            <div class="card-header">
                <div class="card-meta">
                    <span class="badge ${catClass}">${item.category}</span>
                    <span class="card-date">${item.date}</span>
                </div>
                <div class="card-actions">
                    <button class="card-btn copy-btn" title="Copy to clipboard" data-id="${item.id}">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                        </svg>
                    </button>
                    <button class="card-btn tweet-btn btn-tweet" title="Tweet this update" data-id="${item.id}">
                        <svg viewBox="0 0 24 24" fill="currentColor" style="width:14px;height:14px;">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                        <span style="font-size: 0.8rem; margin-left: 4px; font-weight:600;">Tweet</span>
                    </button>
                </div>
            </div>
            <div class="card-body">
                ${item.html}
            </div>
        `;

        // Bind copy button click
        card.querySelector('.copy-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            const copyText = `BigQuery Release Note - ${item.date}\n[Category: ${item.category}]\n\n${item.text}\n\nRead more: ${item.link}`;
            copyToClipboard(copyText, 'Release details copied to clipboard!');
        });

        // Bind tweet button click
        card.querySelector('.tweet-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            openTweetComposer(item);
        });

        return card;
    }

    // -----------------------------------------
    // TWEET COMPOSER MODAL
    // -----------------------------------------

    function generateDefaultTweetText(item) {
        // Create draft tweet components
        // E.g.: "BigQuery Release (June 15, 2026):
        // [Feature] Use Gemini Cloud Assist to analyze SQL...
        // 
        // Read: https://docs.cloud.google.com/bigquery/docs/release-notes#June_15_2026"
        const prefix = `BigQuery Release (${item.date}):\n`;
        const suffix = `\n\nRead more: ${item.link}`;
        
        const maxBodyLength = MAX_TWEET_CHARS - prefix.length - suffix.length;
        
        let body = `[${item.category}] ${item.text}`;
        
        if (body.length > maxBodyLength) {
            body = body.substring(0, maxBodyLength - 3) + "...";
        }
        
        return `${prefix}${body}${suffix}`;
    }

    function openTweetComposer(item) {
        state.selectedReleaseForTweet = item;
        
        // Populate Preview Context Box
        elements.tweetPreviewBadge.className = `badge ${item.category.toLowerCase()}`;
        elements.tweetPreviewBadge.textContent = item.category;
        elements.tweetPreviewDate.textContent = item.date;
        elements.tweetPreviewText.textContent = item.text;

        // Set initial draft text
        const defaultTweet = generateDefaultTweetText(item);
        elements.tweetTextarea.value = defaultTweet;
        
        // Trigger word counter check
        handleTweetInputChange();

        // Show Modal
        elements.tweetModal.style.display = 'flex';
        document.body.style.overflow = 'hidden'; // Lock background scrolling
        elements.tweetTextarea.focus();
    }

    function closeTweetComposer() {
        elements.tweetModal.style.display = 'none';
        document.body.style.overflow = ''; // Unlock scrolling
        state.selectedReleaseForTweet = null;
    }

    function handleTweetInputChange() {
        const text = elements.tweetTextarea.value;
        const count = text.length;
        const remaining = MAX_TWEET_CHARS - count;
        
        elements.charCount.textContent = remaining;

        // Visual alerts on count styling
        elements.charCount.classList.remove('warning', 'error');
        if (remaining <= 20 && remaining >= 0) {
            elements.charCount.classList.add('warning');
        } else if (remaining < 0) {
            elements.charCount.classList.add('error');
        }

        // Update radial progress bar
        const percent = Math.min((count / MAX_TWEET_CHARS) * 100, 100);
        elements.radialBar.setAttribute('stroke-dasharray', `${percent}, 100`);
        
        // Color transition for the radial progress
        if (remaining < 0) {
            elements.radialBar.style.stroke = 'var(--color-issue)';
        } else if (remaining <= 20) {
            elements.radialBar.style.stroke = 'var(--color-change)';
        } else {
            elements.radialBar.style.stroke = 'var(--color-feature)';
        }

        // Disable tweet button if empty or over limit
        elements.submitTweetBtn.disabled = (count === 0 || remaining < 0);
    }

    function submitTweet() {
        const text = elements.tweetTextarea.value.trim();
        if (!text || text.length > MAX_TWEET_CHARS) {
            showToast('Cannot post: Tweet exceeds 280 characters or is empty.', 'error');
            return;
        }

        // Twitter web share intent URL
        const tweetUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;
        
        // Open sharing tab
        window.open(tweetUrl, '_blank', 'noopener,noreferrer');
        
        showToast('Opening Twitter/X in a new tab...', 'success');
        closeTweetComposer();
    }

    // -----------------------------------------
    // UI UTILITIES & TOASTS
    // -----------------------------------------

    function showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        let iconMarkup = '';
        if (type === 'success') {
            iconMarkup = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon" style="color:var(--color-feature);"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>';
        } else if (type === 'error') {
            iconMarkup = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon" style="color:var(--color-issue);"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>';
        } else {
            iconMarkup = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon" style="color:var(--color-primary);"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>';
        }

        toast.innerHTML = `
            ${iconMarkup}
            <span>${message}</span>
            <button class="toast-close">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px;"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
        `;

        elements.toastContainer.appendChild(toast);

        // Bind close button
        toast.querySelector('.toast-close').addEventListener('click', () => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(10px) scale(0.9)';
            setTimeout(() => toast.remove(), 250);
        });

        // Auto remove
        setTimeout(() => {
            if (toast.parentNode) {
                toast.style.opacity = '0';
                toast.style.transform = 'translateY(10px) scale(0.9)';
                setTimeout(() => toast.remove(), 250);
            }
        }, 4000);
    }

    function copyToClipboard(text, successMessage) {
        navigator.clipboard.writeText(text).then(() => {
            showToast(successMessage, 'success');
        }).catch(err => {
            console.error('Could not copy text: ', err);
            showToast('Failed to copy. Please copy manually.', 'error');
        });
    }

    function exportToCSV() {
        if (state.filteredReleases.length === 0) {
            showToast('No updates to export.', 'error');
            return;
        }

        const headers = ['Date', 'Category', 'Description', 'Link'];
        const rows = state.filteredReleases.map(item => [
            item.date,
            item.category,
            item.text,
            item.link
        ]);

        const csvContent = [
            headers.join(','),
            ...rows.map(row => row.map(val => {
                const escaped = String(val).replace(/"/g, '""');
                return `"${escaped}"`;
            }).join(','))
        ].join('\n');

        // Create a download link
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        
        // Format filename with active filters if possible
        let filename = 'bigquery_release_notes';
        if (state.activeCategory !== 'all') {
            filename += `_${state.activeCategory.toLowerCase()}`;
        }
        if (state.searchQuery.trim() !== '') {
            filename += `_search`;
        }
        filename += '.csv';

        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showToast(`Exported ${state.filteredReleases.length} updates to CSV!`, 'success');
    }

    // Theme Management
    function initTheme() {
        const savedTheme = localStorage.getItem('theme') || 'dark';
        if (savedTheme === 'light') {
            document.body.classList.add('light-theme');
            setThemeIcon('light');
        } else {
            document.body.classList.remove('light-theme');
            setThemeIcon('dark');
        }
    }

    function toggleTheme() {
        if (document.body.classList.contains('light-theme')) {
            document.body.classList.remove('light-theme');
            localStorage.setItem('theme', 'dark');
            setThemeIcon('dark');
            showToast('Dark theme activated!', 'info');
        } else {
            document.body.classList.add('light-theme');
            localStorage.setItem('theme', 'light');
            setThemeIcon('light');
            showToast('Light theme activated!', 'info');
        }
    }

    function setThemeIcon(theme) {
        const themeIcon = document.getElementById('theme-icon');
        if (!themeIcon) return;
        
        const sunIconPath = `<circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>`;
        const moonIconPath = `<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>`;
        
        themeIcon.innerHTML = theme === 'light' ? sunIconPath : moonIconPath;
    }

    // -----------------------------------------
    // EVENT LISTENERS BINDING
    // -----------------------------------------

    // Refresh button click
    elements.refreshBtn.addEventListener('click', () => {
        fetchReleases(true);
    });

    // Export to CSV button click
    elements.exportCsvBtn.addEventListener('click', exportToCSV);

    // Theme Toggle click
    elements.themeToggleBtn.addEventListener('click', toggleTheme);

    // Search input changes
    elements.searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value;
        if (state.searchQuery.trim() !== '') {
            elements.searchClearBtn.style.display = 'flex';
        } else {
            elements.searchClearBtn.style.display = 'none';
        }
        renderFeed();
    });

    // Search clear button
    elements.searchClearBtn.addEventListener('click', () => {
        elements.searchInput.value = '';
        state.searchQuery = '';
        elements.searchClearBtn.style.display = 'none';
        renderFeed();
    });

    // Sidebar Category filters click delegation
    elements.categoryFilters.addEventListener('click', (e) => {
        const btn = e.target.closest('.cat-filter');
        if (btn) {
            const category = btn.dataset.category;
            setCategoryFilter(category);
        }
    });

    // Sorting select change
    elements.sortSelect.addEventListener('change', (e) => {
        state.sortOrder = e.target.value;
        renderFeed();
    });

    // Reset filters button in Empty State
    elements.resetFiltersBtn.addEventListener('click', () => {
        elements.searchInput.value = '';
        state.searchQuery = '';
        elements.searchClearBtn.style.display = 'none';
        setCategoryFilter('all');
    });

    // Modal Close operations
    elements.closeModalBtn.addEventListener('click', closeTweetComposer);
    elements.cancelTweetBtn.addEventListener('click', closeTweetComposer);
    
    // Close modal on clicking backdrop
    elements.tweetModal.addEventListener('click', (e) => {
        if (e.target === elements.tweetModal) {
            closeTweetComposer();
        }
    });

    // Handle Escape key to close modal
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && elements.tweetModal.style.display === 'flex') {
            closeTweetComposer();
        }
    });

    // Tweet text area input handler
    elements.tweetTextarea.addEventListener('input', handleTweetInputChange);

    // Tweet post submission button
    elements.submitTweetBtn.addEventListener('click', submitTweet);

    // -----------------------------------------
    // INITIAL LOAD
    // -----------------------------------------
    initTheme();
    fetchReleases(false);
});

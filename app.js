const RAW_MD_URL = "https://raw.githubusercontent.com/felladrin/awesome-ai-web-search/refs/heads/main/README.md";

let toolsData = [];
let currentFilter = 'All';
let currentSort = 'date-desc';
let searchQuery = '';

// DOM Elements
const grid = document.getElementById('grid');
const searchInput = document.getElementById('searchInput');
const filterBtns = document.querySelectorAll('.filter-btn');
const sortSelect = document.getElementById('sortSelect');
const loading = document.getElementById('loading');
const noResults = document.getElementById('no-results');

// Parse markdown tables from the README string
function parseMarkdown(md) {
    const lines = md.split('\n');
    let mode = ''; // 'os' or 'cs'
    let data = [];
    
    for (const line of lines) {
        if (line.includes('## Open Source')) {
            mode = 'Open Source';
            continue;
        } else if (line.includes('## Closed Source')) {
            mode = 'Closed Source';
            continue;
        }
        
        // Match table rows: | Data | Data | Data | etc.
        // Ignore headers by checking if it starts with | and doesn't contain --
        if (line.trim().startsWith('|') && !line.includes('---')) {
            const cols = line.split('|').map(col => col.trim()).filter(col => col.length > 0);
            if (cols.length >= 2) {
                // The columns are markdown links: [Text](URL)
                const dateRaw = cols[0];
                const softwareRaw = cols[1];
                const previewRaw = cols[2] || '';
                
                // Helper to extract text and URL from [text](url)
                const extractLink = (markdownLink) => {
                    const match = markdownLink.match(/\[([^\]]+)\]\(([^)]+)\)/);
                    if (match) {
                        return { text: match[1], url: match[2] };
                    }
                    return { text: markdownLink, url: '' }; // fallback
                };
                
                const dateData = extractLink(dateRaw);
                const softwareData = extractLink(softwareRaw);
                const previewData = extractLink(previewRaw);
                
                // Filter out non-data rows like "Initial Commit" header if it slips through
                if (dateData.text === 'Initial Commit' || dateData.text === 'Launch Date') continue;
                
                if (softwareData.text) {
                    data.push({
                        id: softwareData.text.toLowerCase().replace(/\s+/g, '-'),
                        type: mode,
                        date: dateData.text,
                        commitUrl: dateData.url,
                        name: softwareData.text,
                        url: softwareData.url,
                        previewText: previewData.text || '',
                        previewUrl: previewData.url || '',
                    });
                }
            }
        }
    }
    return data;
}

// Fetch and init
async function initApp() {
    try {
        const response = await fetch(RAW_MD_URL);
        const mdText = await response.text();
        toolsData = parseMarkdown(mdText);
        
        // Hide loading
        loading.classList.add('hidden');
        
        // Setup Event Listeners after data is loaded
        setupEventListeners();
        
        // Render initial
        renderGrid();
    } catch (e) {
        console.error("Failed to fetch data", e);
        loading.innerHTML = `<p>Error loading data. Please refresh. (${e.message})</p>`;
    }
}

// Render Functions
function getFavorites() {
    return JSON.parse(localStorage.getItem('ai-web-search-favs') || '[]');
}

function toggleFavorite(id, btnElement) {
    let favs = getFavorites();
    if (favs.includes(id)) {
        favs = favs.filter(f => f !== id);
        btnElement.classList.remove('favorited');
    } else {
        favs.push(id);
        btnElement.classList.add('favorited');
    }
    localStorage.setItem('ai-web-search-favs', JSON.stringify(favs));
    
    // If currently on favorites tab, re-render
    if (currentFilter === 'Favorites') {
        renderGrid();
    }
}

function renderGrid() {
    const favs = getFavorites();
    
    // filter
    let filtered = toolsData.filter(tool => {
        const matchesSearch = tool.name.toLowerCase().includes(searchQuery.toLowerCase());
        let matchesFilter = true;
        if (currentFilter === 'Open Source' || currentFilter === 'Closed Source') {
            matchesFilter = tool.type === currentFilter;
        } else if (currentFilter === 'Favorites') {
            matchesFilter = favs.includes(tool.id);
        }
        return matchesSearch && matchesFilter;
    });
    
    // sort
    filtered.sort((a, b) => {
        if (currentSort === 'name-asc') {
            return a.name.localeCompare(b.name);
        } else if (currentSort === 'date-desc') {
            // Newest first
            return new Date(b.date) - new Date(a.date);
        } else {
            // Oldest first
            return new Date(a.date) - new Date(b.date);
        }
    });
    
    // render HTML
    grid.innerHTML = '';
    
    if (filtered.length === 0) {
        noResults.classList.remove('hidden');
    } else {
        noResults.classList.add('hidden');
        
        filtered.forEach(tool => {
            const isFav = favs.includes(tool.id);
            const badgeClass = tool.type === 'Open Source' ? 'badge-os' : 'badge-cs';
            
            const card = document.createElement('div');
            card.className = 'card';
            card.innerHTML = `
                <div class="card-header">
                    <a href="${tool.url}" target="_blank" class="card-title">${tool.name}</a>
                    <button class="fav-btn ${isFav ? 'favorited' : ''}" aria-label="Toggle favorite" data-id="${tool.id}">
                        <svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                    </button>
                </div>
                <div class="card-meta">
                    <span class="badge ${badgeClass}">${tool.type}</span>
                    <span class="card-date">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                        ${tool.date}
                    </span>
                </div>
                <div class="card-links">
                    <a href="${tool.url}" target="_blank" class="btn-link btn-primary">Visit Site</a>
                    ${tool.previewUrl ? `<a href="${tool.previewUrl}" target="_blank" class="btn-link btn-secondary">${tool.previewText || 'Preview'}</a>` : ''}
                </div>
            `;
            
            // Attach fav listener
            const favBtn = card.querySelector('.fav-btn');
            favBtn.addEventListener('click', () => toggleFavorite(tool.id, favBtn));
            
            grid.appendChild(card);
        });
    }
}

// Listeners
function setupEventListeners() {
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        renderGrid();
    });
    
    sortSelect.addEventListener('change', (e) => {
        currentSort = e.target.value;
        renderGrid();
    });
    
    filterBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            // Update active state
            filterBtns.forEach(b => b.classList.remove('active'));
            const targetBtn = e.currentTarget;
            targetBtn.classList.add('active');
            
            // Render
            currentFilter = targetBtn.dataset.filter;
            renderGrid();
        });
    });
}

// Start
document.addEventListener('DOMContentLoaded', initApp);

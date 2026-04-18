// Google Gemini API Configuration
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent';

// State Management
let currentListing = null;
let history = JSON.parse(localStorage.getItem('listingHistory')) || [];

// DOM Elements
const form = document.getElementById('listingForm');
const generateBtn = document.getElementById('generateBtn');
const loadingSpinner = document.getElementById('loadingSpinner');
const outputContent = document.getElementById('outputContent');
const errorMessage = document.getElementById('errorMessage');
const historyList = document.getElementById('historyList');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
const copyAllBtn = document.getElementById('copyAllBtn');
const downloadBtn = document.getElementById('downloadBtn');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    loadHistoryUI();
    form.addEventListener('submit', handleGenerate);
    clearHistoryBtn.addEventListener('click', clearHistory);
    copyAllBtn.addEventListener('click', copyAllContent);
    downloadBtn.addEventListener('click', downloadAsText);
});

// Main Generate Function
async function handleGenerate(e) {
    e.preventDefault();
    
    // Get form values
    const productName = document.getElementById('productName').value.trim();
    const country = document.getElementById('country').value;
    const platform = document.getElementById('platform').value;
    const productFeatures = document.getElementById('productFeatures').value.trim();
    const apiKey = document.getElementById('apiKey').value.trim();

    // Validation
    if (!productName || !country || !platform || !apiKey) {
        showError('Please fill in all required fields (marked with *)');
        return;
    }

    if (apiKey.length < 30) {
        showError('Invalid API key. Please check and try again.');
        return;
    }

    // Show loading
    outputContent.style.display = 'none';
    errorMessage.style.display = 'none';
    loadingSpinner.style.display = 'block';
    generateBtn.disabled = true;

    try {
        // Create prompt
        const prompt = createPrompt(productName, country, platform, productFeatures);
        
        // Call Gemini API
        const response = await fetch(`${GEMINI_API_URL}?key=${apiKey}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                contents: [{
                    parts: [{
                        text: prompt
                    }]
                }]
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error?.message || 'API Error: ' + response.statusText);
        }

        const data = await response.json();
        const generatedText = data.candidates[0].content.parts[0].text;

        // Parse response
        const listing = parseResponse(generatedText);
        currentListing = listing;

        // Save to history
        saveToHistory(listing, productName, country, platform);

        // Display output
        displayListing(listing);
        loadingSpinner.style.display = 'none';
        outputContent.style.display = 'block';

    } catch (error) {
        console.error('Error:', error);
        showError(`Error: ${error.message}`);
        loadingSpinner.style.display = 'none';
    } finally {
        generateBtn.disabled = false;
    }
}

// Create Prompt for Gemini
function createPrompt(productName, country, platform, features) {
    const countryTone = {
        'USA': 'American English',
        'UK': 'British English',
        'India': 'Indian English',
        'Canada': 'Canadian English',
        'Australia': 'Australian English',
        'Germany': 'English for German market',
        'France': 'English for French market',
        'Japan': 'English for Japanese market'
    };

    const platformTone = {
        'Amazon': 'informative and structured',
        'eBay': 'simple and direct',
        'TikTok Shop': 'engaging and trendy',
        'Shopify': 'premium and brand-like'
    };

    return `You are an eCommerce SEO expert and product listing specialist. Generate a HIGH-CONVERTING, SEO-OPTIMIZED product listing.

PRODUCT DETAILS:
- Product Name: ${productName}
- Target Country: ${country}
- Platform: ${platform}
- Key Features: ${features || 'Not provided'}

REQUIREMENTS:
- Do NOT include any brand names (no Nike, Apple, etc.)
- Do NOT include copyrighted or trademarked terms
- Avoid restricted words ("best ever", "guaranteed", "100% cure", etc.)
- Use ${countryTone[country]} - natural and clear language
- Tone should be ${platformTone[platform]}
- No keyword stuffing

Please generate in this EXACT JSON format:

{
  "seoTitle": "Your title here (max 180 characters, include main keywords naturally)",
  "bulletPoints": [
    "First benefit/feature",
    "Second benefit/feature",
    "Third benefit/feature",
    "Fourth benefit/feature",
    "Fifth benefit/feature"
  ],
  "description": "Your product description here (150-300 words, persuasive and easy to read, focus on benefits + use cases)",
  "keywords": "keyword1, keyword2, keyword3, keyword4, keyword5, keyword6, keyword7, keyword8, keyword9, keyword10",
  "tone": "Specific tone recommendation for ${platform} listings"
}

Generate the JSON response only, no additional text.`;
}

// Parse API Response
function parseResponse(text) {
    try {
        // Extract JSON from response
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            throw new Error('Could not extract JSON from response');
        }
        
        const listing = JSON.parse(jsonMatch[0]);
        
        return {
            seoTitle: listing.seoTitle || '',
            bulletPoints: Array.isArray(listing.bulletPoints) ? listing.bulletPoints : [],
            description: listing.description || '',
            keywords: listing.keywords || '',
            tone: listing.tone || ''
        };
    } catch (error) {
        console.error('Parse error:', error);
        throw new Error('Failed to parse API response. Please try again.');
    }
}

// Display Listing
function displayListing(listing) {
    // Title
    const titleEl = document.getElementById('seoTitle');
    titleEl.textContent = listing.seoTitle;
    document.getElementById('titleCount').textContent = listing.seoTitle.length;

    // Bullet Points
    const bulletList = document.getElementById('bulletPoints');
    bulletList.innerHTML = listing.bulletPoints
        .map(point => `<li>${escapeHtml(point)}</li>`)
        .join('');

    // Description
    const descEl = document.getElementById('description');
    descEl.textContent = listing.description;
    const wordCount = listing.description.split(/\s+/).length;
    document.getElementById('descCount').textContent = wordCount;

    // Keywords
    const keywordsEl = document.getElementById('keywords');
    const keywordArray = listing.keywords.split(',').map(k => k.trim());
    keywordsEl.innerHTML = keywordArray
        .map(keyword => `<span class="keyword-tag">${escapeHtml(keyword)}</span>`)
        .join('');

    // Tone
    document.getElementById('tone').textContent = listing.tone;
}

// Copy Functions
function copyText(elementId) {
    let text = '';
    
    if (elementId === 'bulletPoints') {
        const items = document.querySelectorAll('#bulletPoints li');
        text = Array.from(items).map(li => '• ' + li.textContent).join('\n');
    } else if (elementId === 'keywords') {
        const tags = document.querySelectorAll('.keyword-tag');
        text = Array.from(tags).map(tag => tag.textContent).join(', ');
    } else {
        const element = document.getElementById(elementId);
        text = element.textContent;
    }
    
    navigator.clipboard.writeText(text).then(() => {
        showNotification('✅ Copied to clipboard!');
    });
}

function copyAllContent() {
    const allText = `
SEO TITLE:
${document.getElementById('seoTitle').textContent}

BULLET POINTS:
${Array.from(document.querySelectorAll('#bulletPoints li'))
    .map(li => '• ' + li.textContent)
    .join('\n')}

DESCRIPTION:
${document.getElementById('description').textContent}

KEYWORDS:
${Array.from(document.querySelectorAll('.keyword-tag'))
    .map(tag => tag.textContent)
    .join(', ')}

TONE:
${document.getElementById('tone').textContent}
    `.trim();
    
    navigator.clipboard.writeText(allText).then(() => {
        showNotification('✅ All content copied to clipboard!');
    });
}

// Download as Text
function downloadAsText() {
    const productName = document.getElementById('productName').value;
    const platform = document.getElementById('platform').value;
    const country = document.getElementById('country').value;
    
    const content = `
eCommerce Product Listing
Generated: ${new Date().toLocaleString()}

PRODUCT: ${productName}
PLATFORM: ${platform}
COUNTRY: ${country}

=====================================

SEO TITLE (${document.getElementById('seoTitle').textContent.length}/180 characters):
${document.getElementById('seoTitle').textContent}

=====================================

BULLET POINTS:
${Array.from(document.getElementById('bulletPoints').querySelectorAll('li'))
    .map((li, i) => `${i + 1}. ${li.textContent}`)
    .join('\n')}

=====================================

DESCRIPTION:
${document.getElementById('description').textContent}

=====================================

KEYWORDS:
${Array.from(document.querySelectorAll('.keyword-tag'))
    .map(tag => tag.textContent)
    .join(', ')}

=====================================

TONE GUIDELINES:
${document.getElementById('tone').textContent}

=====================================

Generated by: eCommerce Listing Generator
Powered by Google Gemini AI
    `.trim();

    const blob = new Blob([content], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `listing_${Date.now()}.txt`;
    a.click();
    window.URL.revokeObjectURL(url);
    
    showNotification('📥 File downloaded!');
}

// History Management
function saveToHistory(listing, productName, country, platform) {
    const historyItem = {
        id: Date.now(),
        productName,
        country,
        platform,
        listing,
        timestamp: new Date().toLocaleString()
    };
    
    history.unshift(historyItem);
    if (history.length > 20) history.pop(); // Limit to 20 items
    
    localStorage.setItem('listingHistory', JSON.stringify(history));
    loadHistoryUI();
}

function loadHistoryUI() {
    if (history.length === 0) {
        historyList.innerHTML = '<p class="empty-history">No listings yet</p>';
        return;
    }
    
    historyList.innerHTML = history.map(item => `
        <div class="history-item" onclick="loadFromHistory(${item.id})">
            <div class="history-item-title">📦 ${escapeHtml(item.productName)}</div>
            <div class="history-item-meta">
                ${item.platform} • ${item.country} • ${item.timestamp}
            </div>
        </div>
    `).join('');
}

function loadFromHistory(id) {
    const item = history.find(h => h.id === id);
    if (item) {
        document.getElementById('productName').value = item.productName;
        document.getElementById('country').value = item.country;
        document.getElementById('platform').value = item.platform;
        
        currentListing = item.listing;
        displayListing(item.listing);
        loadingSpinner.style.display = 'none';
        outputContent.style.display = 'block';
        
        window.scrollTo({ top: 0, behavior: 'smooth' });
        showNotification('📋 Listing loaded from history');
    }
}

function clearHistory() {
    if (confirm('Are you sure you want to clear all history?')) {
        history = [];
        localStorage.removeItem('listingHistory');
        loadHistoryUI();
        showNotification('🗑️ History cleared');
    }
}

// Utility Functions
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.style.display = 'block';
    outputContent.style.display = 'none';
    loadingSpinner.style.display = 'none';
}

function showNotification(message) {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #10b981;
        color: white;
        padding: 15px 25px;
        border-radius: 8px;
        z-index: 1000;
        animation: slideIn 0.3s ease;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}

// Add slide animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(400px);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(400px);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);
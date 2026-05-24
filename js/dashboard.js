// ============================================
// DASHBOARD - COMPLETE FIXED VERSION
// Crime Investigation Tracking System
// ============================================

import { supabase }          from './supabase.js'
import { checkAuth, logout } from './auth.js'

// ============================================
// AUTH CHECK
// ============================================
const user = checkAuth()
if (user) {
    document.getElementById('userName').textContent = user.name
    document.getElementById('userRole').textContent = user.role
}

// ============================================
// SET CURRENT DATE
// ============================================
const now = new Date()
document.getElementById('currentDate').textContent =
    now.toLocaleDateString('en-US', {
        weekday: 'short',
        year:    'numeric',
        month:   'short',
        day:     'numeric'
    })

// ============================================
// LOGOUT
// ============================================
window.handleLogout = function() {
    logout()
}

// ============================================
// LOAD STATS - FIXED
// Uses .length instead of count:exact
// which is unreliable on Supabase free tier
// ============================================
async function loadStats() {
    try {
        // Fetch all data in parallel
        const [
            { data: casesData,         error: e1 },
            { data: suspectsData,      error: e2 },
            { data: evidenceData,      error: e3 },
            { data: investigatorsData, error: e4 },
            { data: arrestsData,       error: e5 }
        ] = await Promise.all([
            supabase
                .from('crime_case')
                .select('case_id, case_status'),
            supabase
                .from('suspect')
                .select('suspect_id'),
            supabase
                .from('evidence')
                .select('evidence_id'),
            supabase
                .from('investigator')
                .select('badge_number'),
            supabase
                .from('arrest')
                .select('arrest_id')
        ])

        // Log any errors but don't crash
        if (e1) console.warn('Cases error:',       e1)
        if (e2) console.warn('Suspects error:',    e2)
        if (e3) console.warn('Evidence error:',    e3)
        if (e4) console.warn('Investigators error:',e4)
        if (e5) console.warn('Arrests error:',     e5)

        // Calculate counts using .length
        const totalCases        = casesData?.length        || 0
        const totalSuspects     = suspectsData?.length     || 0
        const totalEvidence     = evidenceData?.length     || 0
        const totalInvestigators= investigatorsData?.length|| 0
        const totalArrests      = arrestsData?.length      || 0

        // Calculate open/closed from casesData
        const openCases = casesData?.filter(c =>
            c.case_status === 'Open' ||
            c.case_status === 'Active'
        ).length || 0

        const closedCases = casesData?.filter(c =>
            c.case_status === 'Closed'
        ).length || 0

        // ── Update DOM ──────────────────────────
        animateCount('totalCases',         totalCases)
        animateCount('totalSuspects',      totalSuspects)
        animateCount('totalEvidence',      totalEvidence)
        animateCount('totalInvestigators', totalInvestigators)
        animateCount('openCases',          openCases)
        animateCount('closedCases',        closedCases)
        animateCount('totalArrests',       totalArrests)

    } catch (error) {
        console.error('Error loading stats:', error)
    }
}

// ============================================
// ANIMATE COUNT (nice number roll-up effect)
// ============================================
function animateCount(elementId, target) {
    const el = document.getElementById(elementId)
    if (!el) return

    const duration = 800  // ms
    const steps    = 30
    const stepTime = duration / steps
    const increment = target / steps
    let current = 0
    let step    = 0

    const timer = setInterval(() => {
        step++
        current = Math.min(Math.round(increment * step), target)
        el.textContent = current

        if (step >= steps) {
            el.textContent = target  // ensure exact value
            clearInterval(timer)
        }
    }, stepTime)
}

// ============================================
// LOAD RECENT CASES
// ============================================
async function loadRecentCases() {
    const tbody = document.getElementById('recentCasesTable')

    try {
        // Load cases
        const { data: cases, error: casesError } = await supabase
            .from('crime_case')
            .select('case_id, crime_type, case_status, date_opened, incident_summary, badge_number')
            .order('date_opened', { ascending: false })
            .limit(8)

        if (casesError) throw casesError

        if (!cases || cases.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6">
                        <div class="empty-state">
                            <i class="fas fa-folder-open"></i>
                            <p>No cases found</p>
                        </div>
                    </td>
                </tr>`
            return
        }

        // Load investigators separately to avoid FK issues
        const { data: investigators } = await supabase
            .from('investigator')
            .select('badge_number, full_name')

        // Create a lookup map for investigators
        const invMap = {}
        investigators?.forEach(inv => {
            invMap[inv.badge_number] = inv.full_name
        })

        // Render table rows
        tbody.innerHTML = cases.map(c => `
            <tr>
                <td style="color:white;font-weight:700;">
                    #${c.case_id}
                </td>
                <td>${c.crime_type}</td>
                <td>${getStatusBadge(c.case_status)}</td>
                <td>${formatDate(c.date_opened)}</td>
                <td>${invMap[c.badge_number] || 'Unassigned'}</td>
                <td style="color:var(--text-muted);">
                    ${truncate(c.incident_summary, 40)}
                </td>
            </tr>
        `).join('')

    } catch (error) {
        console.error('Error loading recent cases:', error)
        tbody.innerHTML = `
            <tr>
                <td colspan="6"
                    style="text-align:center;
                           color:#ef4444;
                           padding:20px;">
                    <i class="fas fa-triangle-exclamation"></i>
                    Error loading cases. Check console.
                </td>
            </tr>`
    }
}

// ============================================
// LOAD QUICK STATS BOTTOM ROW
// (Extra info shown below main stats)
// ============================================
async function loadQuickInfo() {
    try {
        // Most recent arrest
        const { data: recentArrest } = await supabase
            .from('arrest')
            .select('arrest_date, arresting_officer')
            .order('arrest_date', { ascending: false })
            .limit(1)
            .single()

        // Most recent evidence
        const { data: recentEvidence } = await supabase
            .from('evidence')
            .select('item_type, collection_timestamp')
            .order('collection_timestamp', { ascending: false })
            .limit(1)
            .single()

        // You can display these anywhere you want
        // For now just log them
        if (recentArrest) {
            console.log('Latest arrest:', recentArrest)
        }
        if (recentEvidence) {
            console.log('Latest evidence:', recentEvidence)
        }

    } catch (err) {
        // Non-critical — just log
        console.warn('Quick info load warning:', err)
    }
}

// ============================================
// AUTO REFRESH
// Refreshes stats every 30 seconds
// so new data always shows
// ============================================
function startAutoRefresh() {
    setInterval(() => {
        loadStats()
        loadRecentCases()
    }, 30000) // 30 seconds
}

// ============================================
// HELPER FUNCTIONS
// ============================================
function getStatusBadge(status) {
    const badges = {
        'Open':   '<span class="badge badge-danger">Open</span>',
        'Active': '<span class="badge badge-warning">Active</span>',
        'Closed': '<span class="badge badge-success">Closed</span>',
    }
    return badges[status] ||
        `<span class="badge badge-info">${status}</span>`
}

function formatDate(dateStr) {
    if (!dateStr) return 'N/A'
    return new Date(dateStr).toLocaleDateString('en-US', {
        year:  'numeric',
        month: 'short',
        day:   'numeric'
    })
}

function truncate(str, length) {
    if (!str) return 'N/A'
    return str.length > length
        ? str.substring(0, length) + '...'
        : str
}

// ============================================
// INITIALIZE ALL
// ============================================
async function init() {
    await Promise.all([
        loadStats(),
        loadRecentCases(),
        loadQuickInfo()
    ])

    // Start auto refresh
    startAutoRefresh()
}

init()
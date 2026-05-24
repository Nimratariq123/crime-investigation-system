// ============================================
// SUSPECTS PAGE - COMPLETE WITH CASE LINKING
// Crime Investigation Tracking System
// ============================================

import { supabase }          from './supabase.js'
import { checkAuth, logout } from './auth.js'

const user = checkAuth()
if (user) {
    document.getElementById('userRole').textContent = user.role
}

window.handleLogout = function() { logout() }

// Global state
let allSuspects      = []
let currentSuspectId = null   // used for link-to-case modal

// ============================================
// LOAD SUSPECTS
// ============================================
async function loadSuspects() {
    try {
        const { data: suspects, error } = await supabase
            .from('suspect')
            .select(`
                *,
                suspect_alias ( alias_name ),
                suspect_case  ( 
                    case_id,
                    role,
                    crime_case (
                        case_id,
                        crime_type,
                        case_status
                    )
                )
            `)
            .order('suspect_id')

        if (error) throw error

        allSuspects = suspects || []
        document.getElementById('totalCount').textContent = allSuspects.length
        renderSuspects(allSuspects)

    } catch (err) {
        console.error('Error loading suspects:', err)
        showTableError('suspectsTable', 7)
    }
}

// ============================================
// RENDER TABLE
// ============================================
function renderSuspects(suspects) {
    const tbody = document.getElementById('suspectsTable')

    if (!suspects || suspects.length === 0) {
        tbody.innerHTML = `
            <tr><td colspan="7">
                <div class="empty-state">
                    <i class="fas fa-user-secret"></i>
                    <p>No suspects found</p>
                </div>
            </td></tr>`
        return
    }

    tbody.innerHTML = suspects.map(s => {
        const aliases   = s.suspect_alias?.map(a => a.alias_name).join(', ') || '—'
        const caseCount = s.suspect_case?.length || 0

        // Badge color based on case count
        let casesBadge
        if (caseCount === 0) {
            casesBadge = `<span class="badge badge-danger">No Cases</span>`
        } else if (caseCount === 1) {
            casesBadge = `<span class="badge badge-info">1 Case</span>`
        } else {
            casesBadge = `<span class="badge badge-warning">${caseCount} Cases</span>`
        }

        return `
        <tr>
            <td>#${s.suspect_id}</td>
            <td style="color:white;font-weight:600;">${s.legal_identity}</td>
            <td>${formatDate(s.date_of_birth)}</td>
            <td style="max-width:150px;overflow:hidden;
                       text-overflow:ellipsis;white-space:nowrap;"
                title="${aliases}">
                ${truncate(aliases, 25)}
            </td>
            <td>${casesBadge}</td>
            <td>${s.dna_profile || '—'}</td>
            <td>
                <div style="display:flex;gap:6px;">
                    <button class="btn btn-secondary btn-sm"
                        onclick="viewSuspect(${s.suspect_id})"
                        title="View Profile">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="btn btn-primary btn-sm"
                        onclick="openLinkModal(${s.suspect_id}, '${s.legal_identity.replace(/'/g, "\\'")}')"
                        title="Link to Case"
                        style="background:linear-gradient(135deg,#3b82f6,#1d4ed8);">
                        <i class="fas fa-link"></i>
                    </button>
                    <button class="btn btn-danger btn-sm"
                        onclick="deleteSuspect(${s.suspect_id})"
                        title="Delete">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>`
    }).join('')
}

// ============================================
// FILTER
// ============================================
window.filterSuspects = function(type, btn) {
    document.querySelectorAll('.filter-tab')
        .forEach(t => t.classList.remove('active'))
    btn.classList.add('active')

    if (type === 'multiple') {
        renderSuspects(
            allSuspects.filter(s => (s.suspect_case?.length || 0) > 1)
        )
    } else if (type === 'nocase') {
        renderSuspects(
            allSuspects.filter(s => (s.suspect_case?.length || 0) === 0)
        )
    } else {
        renderSuspects(allSuspects)
    }
}

// ============================================
// SEARCH
// ============================================
window.searchSuspects = function() {
    const q = document.getElementById('searchInput').value.toLowerCase()
    renderSuspects(allSuspects.filter(s =>
        s.legal_identity.toLowerCase().includes(q) ||
        (s.dna_profile && s.dna_profile.toLowerCase().includes(q)) ||
        s.suspect_alias?.some(a =>
            a.alias_name.toLowerCase().includes(q)
        ) ||
        s.suspect_case?.some(sc =>
            sc.crime_case?.crime_type?.toLowerCase().includes(q)
        )
    ))
}

// ============================================
// VIEW SUSPECT
// ============================================
window.viewSuspect = async function(id) {
    try {
        const { data: s, error } = await supabase
            .from('suspect')
            .select(`
                *,
                suspect_alias ( alias_name ),
                suspect_case  ( 
                    case_id, 
                    role,
                    crime_case ( 
                        case_id,
                        crime_type, 
                        case_status,
                        date_opened
                    )
                )
            `)
            .eq('suspect_id', id)
            .single()

        if (error) throw error

        // Build aliases
        const aliases = s.suspect_alias?.length
            ? s.suspect_alias.map(a =>
                `<span class="badge badge-purple"
                    style="margin:2px;">${a.alias_name}</span>`
              ).join('')
            : '<span style="color:var(--text-muted)">No aliases recorded</span>'

        // Build linked cases
        const casesHtml = s.suspect_case?.length
            ? s.suspect_case.map(sc => {
                const c = sc.crime_case
                const roleColor = {
                    'Primary Suspect':    '#ef4444',
                    'Accomplice':         '#f59e0b',
                    'Person of Interest': '#3b82f6',
                    'Witness':            '#10b981',
                }[sc.role] || '#a78bfa'

                return `
                <div style="
                    display:flex;align-items:center;gap:10px;
                    padding:10px 12px;
                    background:var(--secondary);
                    border-radius:8px;
                    margin-bottom:8px;
                    border-left:3px solid ${roleColor};
                ">
                    <span style="
                        color:white;font-weight:700;
                        font-size:14px;min-width:35px;">
                        #${sc.case_id}
                    </span>
                    <span style="
                        color:var(--text-secondary);
                        font-size:13px;flex:1;">
                        ${c?.crime_type || '—'}
                    </span>
                    ${getStatusBadge(c?.case_status)}
                    <span style="
                        padding:3px 10px;border-radius:50px;
                        font-size:11px;font-weight:600;
                        background:${roleColor}22;
                        color:${roleColor};
                        border:1px solid ${roleColor}44;">
                        ${sc.role || 'Unknown'}
                    </span>
                    <span style="color:var(--text-muted);font-size:11px;">
                        ${formatDate(c?.date_opened)}
                    </span>
                </div>`
              }).join('')
            : `<div style="
                text-align:center;padding:25px;
                color:var(--text-muted);
                background:var(--secondary);
                border-radius:8px;
                border:1px dashed var(--card-border);">
                <i class="fas fa-folder-open"
                   style="font-size:28px;margin-bottom:8px;
                          display:block;opacity:0.3;"></i>
                <p style="font-size:13px;">No cases linked to this suspect</p>
                <button class="btn btn-primary btn-sm"
                    style="margin-top:10px;"
                    onclick="closeViewModal();
                             openLinkModal(${s.suspect_id},
                             '${s.legal_identity.replace(/'/g, "\\'")}')">
                    <i class="fas fa-link"></i> Link to a Case
                </button>
               </div>`

        document.getElementById('viewModalBody').innerHTML = `

            <!-- Personal Info -->
            <div class="detail-grid">
                <div class="detail-item">
                    <label>Suspect ID</label>
                    <p>#${s.suspect_id}</p>
                </div>
                <div class="detail-item">
                    <label>Legal Identity</label>
                    <p style="color:white;font-weight:600;">${s.legal_identity}</p>
                </div>
                <div class="detail-item">
                    <label>Date of Birth</label>
                    <p>${formatDate(s.date_of_birth)}</p>
                </div>
                <div class="detail-item">
                    <label>DNA Profile</label>
                    <p>${s.dna_profile || '—'}</p>
                </div>
                <div class="detail-item detail-full">
                    <label>Physical Description</label>
                    <p>${s.physical_description || '—'}</p>
                </div>
                <div class="detail-item detail-full">
                    <label>Known Aliases</label>
                    <div style="margin-top:5px;">${aliases}</div>
                </div>
            </div>

            <!-- Linked Cases Section -->
            <div style="margin-top:20px;">
                <div style="
                    display:flex;align-items:center;
                    justify-content:space-between;
                    margin-bottom:12px;">
                    <div style="display:flex;align-items:center;gap:8px;">
                        <i class="fas fa-folder-open"
                           style="color:var(--highlight);"></i>
                        <span style="
                            font-size:11px;color:var(--text-muted);
                            text-transform:uppercase;letter-spacing:0.5px;
                            font-weight:700;">
                            Linked Cases
                        </span>
                        <span class="badge badge-info">
                            ${s.suspect_case?.length || 0}
                        </span>
                    </div>
                    <button class="btn btn-primary btn-sm"
                        onclick="closeViewModal();
                                 openLinkModal(${s.suspect_id},
                                 '${s.legal_identity.replace(/'/g, "\\'")}')">
                        <i class="fas fa-link"></i>
                        Link to Case
                    </button>
                </div>
                ${casesHtml}
            </div>`

        document.getElementById('viewModal').classList.add('active')

    } catch (err) {
        console.error('Error viewing suspect:', err)
        alert('Error loading suspect details!')
    }
}

window.closeViewModal = function() {
    document.getElementById('viewModal').classList.remove('active')
}

// ============================================
// LINK TO CASE MODAL
// ============================================
window.openLinkModal = async function(suspectId, suspectName) {
    currentSuspectId = suspectId

    // Set suspect name in modal
    document.getElementById('linkSuspectName').textContent = suspectName

    // Load all cases into dropdown
    // Filter out cases already linked to this suspect
    const suspect = allSuspects.find(s => s.suspect_id === suspectId)
    const linkedCaseIds = suspect?.suspect_case?.map(sc => sc.case_id) || []

    const { data: cases, error } = await supabase
        .from('crime_case')
        .select('case_id, crime_type, case_status')
        .order('case_id')

    if (error) {
        console.error('Error loading cases:', error)
        return
    }

    const select = document.getElementById('linkCaseSelect')
    select.innerHTML = '<option value="">-- Select a Case --</option>'

    cases?.forEach(c => {
        // Mark already linked cases
        const isLinked = linkedCaseIds.includes(c.case_id)
        const statusIcon = {
            'Open':   '🔴',
            'Active': '🟡',
            'Closed': '🟢'
        }[c.case_status] || '⚪'

        select.innerHTML += `
            <option value="${c.case_id}" ${isLinked ? 'disabled' : ''}>
                ${isLinked ? '✓ ' : ''}
                ${statusIcon} #${c.case_id} — ${c.crime_type}
                ${isLinked ? '(already linked)' : ''}
            </option>`
    })

    // Reset role
    document.getElementById('linkRole').value = 'Primary Suspect'

    document.getElementById('linkCaseModal').classList.add('active')
}

window.closeLinkModal = function() {
    document.getElementById('linkCaseModal').classList.remove('active')
    currentSuspectId = null
}

// ============================================
// LINK SUSPECT TO CASE (Save)
// ============================================
window.linkSuspectToCase = async function() {
    const caseId = document.getElementById('linkCaseSelect').value
    const role   = document.getElementById('linkRole').value

    if (!caseId) {
        alert('Please select a case!')
        return
    }

    if (!currentSuspectId) {
        alert('No suspect selected!')
        return
    }

    try {
        const { error } = await supabase
            .from('suspect_case')
            .insert([{
                suspect_id: currentSuspectId,
                case_id:    parseInt(caseId),
                role:       role
            }])

        if (error) {
            // Handle duplicate (already linked)
            if (error.code === '23505') {
                alert('This suspect is already linked to this case!')
            } else {
                throw error
            }
            return
        }

        closeLinkModal()
        loadSuspects()
        showSuccess(`Suspect linked to Case #${caseId} as "${role}"!`)

    } catch (err) {
        console.error('Error linking suspect to case:', err)
        alert('Error linking suspect to case: ' + err.message)
    }
}

// ============================================
// ADD SUSPECT MODAL
// ============================================
window.openAddModal = async function() {
    // Load cases for dropdown
    const { data: cases } = await supabase
        .from('crime_case')
        .select('case_id, crime_type, case_status')
        .order('case_id')

    const select = document.getElementById('caseSelect')
    select.innerHTML = '<option value="">-- No Case (add later) --</option>'

    cases?.forEach(c => {
        const statusIcon = {
            'Open':   '🔴',
            'Active': '🟡',
            'Closed': '🟢'
        }[c.case_status] || '⚪'

        select.innerHTML += `
            <option value="${c.case_id}">
                ${statusIcon} #${c.case_id} — ${c.crime_type}
            </option>`
    })

    document.getElementById('addModal').classList.add('active')
}

window.closeAddModal = function() {
    document.getElementById('addModal').classList.remove('active')
    document.getElementById('addSuspectForm').reset()
}

// ============================================
// ADD SUSPECT
// ============================================
window.addSuspect = async function() {
    const legalIdentity = document.getElementById('legalIdentity').value.trim()
    const dob           = document.getElementById('dob').value
    const physicalDesc  = document.getElementById('physicalDesc').value.trim()
    const dnaProfile    = document.getElementById('dnaProfile').value.trim()
    const aliasName     = document.getElementById('aliasName').value.trim()
    const caseId        = document.getElementById('caseSelect').value
    const role          = document.getElementById('suspectRole').value

    if (!legalIdentity) {
        alert('Legal Identity is required!')
        return
    }

    try {
        // STEP 1: Insert the suspect
        const { data: newSuspect, error: suspectError } = await supabase
            .from('suspect')
            .insert([{
                legal_identity:       legalIdentity,
                date_of_birth:        dob          || null,
                physical_description: physicalDesc || null,
                dna_profile:          dnaProfile   || null
            }])
            .select()
            .single()

        if (suspectError) throw suspectError

        const suspectId = newSuspect.suspect_id

        // STEP 2: Insert alias (if provided)
        if (aliasName) {
            const { error: aliasError } = await supabase
                .from('suspect_alias')
                .insert([{
                    suspect_id: suspectId,
                    alias_name: aliasName
                }])

            if (aliasError) console.warn('Alias insert error:', aliasError)
        }

        // STEP 3: Link to case (if selected)
        if (caseId) {
            const { error: caseError } = await supabase
                .from('suspect_case')
                .insert([{
                    suspect_id: suspectId,
                    case_id:    parseInt(caseId),
                    role:       role
                }])

            if (caseError) console.warn('Case link error:', caseError)
        }

        closeAddModal()
        loadSuspects()

        // Show appropriate success message
        const msg = caseId
            ? `Suspect added and linked to Case #${caseId} as "${role}"!`
            : 'Suspect added successfully!'
        showSuccess(msg)

    } catch (err) {
        console.error('Error adding suspect:', err)
        alert('Error adding suspect: ' + err.message)
    }
}

// ============================================
// DELETE SUSPECT
// ============================================
window.deleteSuspect = async function(id) {
    if (!confirm('Are you sure you want to delete this suspect?\nThis will also remove all case links and aliases.')) return

    try {
        const { error } = await supabase
            .from('suspect')
            .delete()
            .eq('suspect_id', id)

        if (error) throw error

        loadSuspects()
        showSuccess('Suspect deleted successfully!')

    } catch (err) {
        console.error('Error deleting suspect:', err)
        alert('Error deleting suspect!')
    }
}

// ============================================
// HELPERS
// ============================================
function getStatusBadge(status) {
    const map = {
        'Open':   '<span class="badge badge-danger">Open</span>',
        'Active': '<span class="badge badge-warning">Active</span>',
        'Closed': '<span class="badge badge-success">Closed</span>',
    }
    return map[status] ||
        `<span class="badge badge-info">${status || '—'}</span>`
}

function formatDate(d) {
    if (!d) return '—'
    return new Date(d).toLocaleDateString('en-US', {
        year: 'numeric', month: 'short', day: 'numeric'
    })
}

function truncate(str, len) {
    if (!str) return '—'
    return str.length > len ? str.substring(0, len) + '…' : str
}

function showTableError(id, cols) {
    document.getElementById(id).innerHTML = `
        <tr><td colspan="${cols}"
            style="text-align:center;color:#ef4444;padding:20px;">
            Error loading data!
        </td></tr>`
}

function showSuccess(msg) {
    const div = document.createElement('div')
    div.style.cssText = `
        position:fixed;top:20px;right:20px;
        background:#10b981;color:white;
        padding:15px 25px;border-radius:10px;
        font-size:14px;font-weight:600;z-index:9999;
        animation:slideInLeft 0.3s ease;
        box-shadow:0 5px 20px rgba(16,185,129,0.3);`
    div.textContent = '✓ ' + msg
    document.body.appendChild(div)
    setTimeout(() => div.remove(), 3000)
}

// ============================================
// INIT
// ============================================
loadSuspects()
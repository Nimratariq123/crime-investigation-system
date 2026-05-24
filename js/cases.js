// ============================================
// CASES PAGE - COMPLETE FIXED VERSION
// Crime Investigation Tracking System
// ============================================

import { supabase }          from './supabase.js'
import { checkAuth, logout } from './auth.js'

const user = checkAuth()
if (user) document.getElementById('userRole').textContent = user.role

window.handleLogout = function() { logout() }

let allCases    = []
let editingCase = null

// ============================================
// LOAD CASES
// ============================================
async function loadCases() {
    try {
        const { data: cases, error } = await supabase
            .from('crime_case')
            .select(`
                case_id,
                crime_type,
                case_status,
                date_opened,
                date_closed,
                incident_summary,
                badge_number
            `)
            .order('date_opened', { ascending: false })

        if (error) throw error

        // Load investigators separately
        const { data: investigators } = await supabase
            .from('investigator')
            .select('badge_number, full_name')

        // Build lookup map
        const invMap = {}
        investigators?.forEach(i => {
            invMap[i.badge_number] = i.full_name
        })

        // Map cases — ensure case_id is always a number
        allCases = (cases || []).map(c => ({
            ...c,
            case_id:           parseInt(c.case_id),
            investigator_name: invMap[c.badge_number] || 'Unassigned'
        }))

        document.getElementById('totalCount').textContent = allCases.length
        renderCases(allCases)

    } catch (err) {
        console.error('Error loading cases:', err)
        showError('casesTable', 8)
    }
}

// ============================================
// RENDER TABLE
// ============================================
function renderCases(cases) {
    const tbody = document.getElementById('casesTable')

    if (!cases || cases.length === 0) {
        tbody.innerHTML = `
            <tr><td colspan="8">
                <div class="empty-state">
                    <i class="fas fa-folder-open"></i>
                    <p>No cases found</p>
                </div>
            </td></tr>`
        return
    }

    tbody.innerHTML = cases.map(c => `
        <tr>
            <td style="color:white;font-weight:700;">
                #${c.case_id}
            </td>
            <td>${c.crime_type}</td>
            <td>${getStatusBadge(c.case_status)}</td>
            <td>${formatDate(c.date_opened)}</td>
            <td>
                ${c.date_closed
                    ? formatDate(c.date_closed)
                    : '<span style="color:#64748b">Ongoing</span>'}
            </td>
            <td>${c.investigator_name}</td>
            <td>${truncate(c.incident_summary, 35)}</td>
            <td>
                <div style="display:flex;gap:6px;">
                    <button
                        class="btn btn-secondary btn-sm"
                        data-id="${c.case_id}"
                        onclick="handleView(this)"
                        title="View Details">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button
                        class="btn btn-primary btn-sm"
                        data-id="${c.case_id}"
                        onclick="handleEdit(this)"
                        title="Edit Case"
                        style="background:linear-gradient(
                            135deg,#3b82f6,#1d4ed8);">
                        <i class="fas fa-pen"></i>
                    </button>
                    <button
                        class="btn btn-danger btn-sm"
                        data-id="${c.case_id}"
                        onclick="handleDeleteCase(this)"
                        title="Delete">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>`).join('')
}

// ============================================
// SAFE HANDLERS — parse INT from data attribute
// ============================================
window.handleView = function(btn) {
    const id = parseInt(btn.getAttribute('data-id'))
    viewCase(id)
}

window.handleEdit = function(btn) {
    const id = parseInt(btn.getAttribute('data-id'))
    openEditModal(id)
}

window.handleDeleteCase = function(btn) {
    const id = parseInt(btn.getAttribute('data-id'))
    deleteCase(id)
}

// ============================================
// FILTER CASES
// ============================================
window.filterCases = function(status) {
    document.querySelectorAll('.filter-tab')
        .forEach(tab => tab.classList.remove('active'))
    event.target.classList.add('active')

    if (status === 'all') {
        renderCases(allCases)
    } else {
        renderCases(allCases.filter(c => c.case_status === status))
    }
}

// ============================================
// SEARCH CASES
// ============================================
window.searchCases = function() {
    const q = document.getElementById('searchInput').value.toLowerCase()
    renderCases(allCases.filter(c =>
        c.crime_type.toLowerCase().includes(q)         ||
        c.case_status.toLowerCase().includes(q)        ||
        c.investigator_name.toLowerCase().includes(q)  ||
        (c.incident_summary &&
            c.incident_summary.toLowerCase().includes(q))
    ))
}

// ============================================
// VIEW CASE
// ============================================
async function viewCase(caseId) {
    const c = allCases.find(x => x.case_id === caseId)
    if (!c) {
        alert('Case not found!')
        return
    }

    document.getElementById('viewModalBody').innerHTML = `
        <div class="detail-grid">
            <div class="detail-item">
                <label>Case ID</label>
                <p style="color:white;font-weight:700;">
                    #${c.case_id}
                </p>
            </div>
            <div class="detail-item">
                <label>Status</label>
                <p>${getStatusBadge(c.case_status)}</p>
            </div>
            <div class="detail-item">
                <label>Crime Type</label>
                <p>${c.crime_type}</p>
            </div>
            <div class="detail-item">
                <label>Investigator</label>
                <p>${c.investigator_name}</p>
            </div>
            <div class="detail-item">
                <label>Date Opened</label>
                <p>${formatDate(c.date_opened)}</p>
            </div>
            <div class="detail-item">
                <label>Date Closed</label>
                <p>${c.date_closed
                    ? formatDate(c.date_closed)
                    : 'Ongoing'}</p>
            </div>
            <div class="detail-item detail-full">
                <label>Incident Summary</label>
                <p>${c.incident_summary || 'No summary available'}</p>
            </div>
        </div>
        <div style="margin-top:15px;text-align:right;">
            <button class="btn btn-primary btn-sm"
                onclick="closeViewModal();openEditModal(${c.case_id})">
                <i class="fas fa-pen"></i>
                Edit This Case
            </button>
        </div>`

    document.getElementById('viewModal').classList.add('active')
}

window.closeViewModal = function() {
    document.getElementById('viewModal').classList.remove('active')
}

// ============================================
// OPEN EDIT MODAL
// ============================================
window.openEditModal = async function(caseId) {
    // Ensure integer
    const id = parseInt(caseId)

    console.log('Opening edit for case ID:', id)

    // Find case in local array
    editingCase = allCases.find(c => c.case_id === id)

    console.log('Found case:', editingCase)

    if (!editingCase) {
        alert(
            `Case #${id} not found!\n\n` +
            `Please refresh the page and try again.`
        )
        return
    }

    // Load investigators for dropdown
    const { data: investigators, error } = await supabase
        .from('investigator')
        .select('badge_number, full_name')
        .order('full_name')

    if (error) {
        console.warn('Error loading investigators:', error)
    }

    const invSelect = document.getElementById('editInvestigatorSelect')
    invSelect.innerHTML =
        '<option value="">-- Select Investigator --</option>'

    investigators?.forEach(inv => {
        const isSelected =
            inv.badge_number === editingCase.badge_number
                ? 'selected' : ''
        invSelect.innerHTML += `
            <option value="${inv.badge_number}" ${isSelected}>
                ${inv.full_name}
            </option>`
    })

    // Populate form fields
    document.getElementById('editCrimeType').value =
        editingCase.crime_type || ''

    document.getElementById('editCaseStatus').value =
        editingCase.case_status || 'Open'

    document.getElementById('editDateOpened').value =
        editingCase.date_opened || ''

    document.getElementById('editDateClosed').value =
        editingCase.date_closed || ''

    document.getElementById('editIncidentSummary').value =
        editingCase.incident_summary || ''

    // Update modal title
    document.getElementById('editModalTitle').textContent =
        `Edit Case #${id}`

    // Open modal
    document.getElementById('editModal').classList.add('active')
}

window.closeEditModal = function() {
    document.getElementById('editModal').classList.remove('active')
    editingCase = null
}

// ============================================
// SAVE EDIT
// ============================================
window.saveEdit = async function() {

    // Safety check
    if (!editingCase) {
        alert(
            'No case selected!\n\n' +
            'Please close this modal and try again.'
        )
        return
    }

    const caseId = editingCase.case_id

    if (!caseId) {
        alert('Case ID missing! Please refresh and try again.')
        return
    }

    // Read form values
    const crimeType  = document.getElementById('editCrimeType').value.trim()
    const status     = document.getElementById('editCaseStatus').value
    const dateOpened = document.getElementById('editDateOpened').value
    const dateClosed = document.getElementById('editDateClosed').value
    const badge      = document.getElementById('editInvestigatorSelect').value
    const summary    = document.getElementById('editIncidentSummary').value.trim()

    // Validation
    if (!crimeType || !dateOpened) {
        alert('Crime Type and Date Opened are required!')
        return
    }

    // Handle date closed logic
    let finalDateClosed = null
    if (status === 'Closed') {
        // Use provided date or auto set to today
        finalDateClosed = dateClosed ||
            new Date().toISOString().split('T')[0]
    }
    // If not Closed, always clear the date
    if (status === 'Open' || status === 'Active') {
        finalDateClosed = null
    }

    console.log('Saving case update:', {
        caseId,
        crimeType,
        status,
        dateOpened,
        finalDateClosed,
        badge,
        summary
    })

    try {
        const { data, error } = await supabase
            .from('crime_case')
            .update({
                crime_type:       crimeType,
                case_status:      status,
                date_opened:      dateOpened,
                date_closed:      finalDateClosed,
                badge_number:     badge || null,
                incident_summary: summary
            })
            .eq('case_id', caseId)
            .select()

        if (error) throw error

        console.log('Update successful:', data)

        closeEditModal()
        await loadCases()
        showSuccess(`Case #${caseId} updated to "${status}"!`)

    } catch (err) {
        console.error('Error updating case:', err)
        alert('Error updating case: ' + err.message)
    }
}

// ============================================
// ADD CASE MODAL
// ============================================
window.openAddModal = async function() {
    const { data: investigators } = await supabase
        .from('investigator')
        .select('badge_number, full_name')
        .order('full_name')

    const select = document.getElementById('investigatorSelect')
    select.innerHTML = '<option value="">Select Investigator</option>'
    investigators?.forEach(inv => {
        select.innerHTML += `
            <option value="${inv.badge_number}">
                ${inv.full_name}
            </option>`
    })

    // Default to today
    document.getElementById('dateOpened').value =
        new Date().toISOString().split('T')[0]

    document.getElementById('addModal').classList.add('active')
}

window.closeAddModal = function() {
    document.getElementById('addModal').classList.remove('active')
    document.getElementById('addCaseForm').reset()
}

// ============================================
// ADD CASE
// ============================================
window.addCase = async function() {
    const crimeType   = document.getElementById('crimeType').value.trim()
    const caseStatus  = document.getElementById('caseStatus').value
    const dateOpened  = document.getElementById('dateOpened').value
    const dateClosed  = document.getElementById('dateClosed').value
    const badgeNumber = document.getElementById('investigatorSelect').value
    const summary     = document.getElementById('incidentSummary').value.trim()

    if (!crimeType || !dateOpened) {
        alert('Please fill in required fields!')
        return
    }

    try {
        const { error } = await supabase
            .from('crime_case')
            .insert([{
                crime_type:       crimeType,
                case_status:      caseStatus,
                date_opened:      dateOpened,
                date_closed:      dateClosed || null,
                badge_number:     badgeNumber || null,
                incident_summary: summary
            }])

        if (error) throw error

        closeAddModal()
        await loadCases()
        showSuccess('New case added successfully!')

    } catch (err) {
        console.error('Error adding case:', err)
        alert('Error adding case: ' + err.message)
    }
}

// ============================================
// DELETE CASE
// ============================================
async function deleteCase(caseId) {
    const c = allCases.find(x => x.case_id === caseId)
    const typeName = c ? c.crime_type : `#${caseId}`

    if (!confirm(
        `Delete case "${typeName}"?\n\n` +
        `This cannot be undone.`
    )) return

    try {
        const { error } = await supabase
            .from('crime_case')
            .delete()
            .eq('case_id', caseId)

        if (error) {
            if (error.code === '23503') {
                alert(
                    'Cannot delete this case!\n\n' +
                    'It has linked records:\n' +
                    '• Evidence\n• Suspects\n• Reports\n• Crime Scenes\n\n' +
                    'Remove linked records first.'
                )
            } else {
                throw error
            }
            return
        }

        await loadCases()
        showSuccess(`Case "${typeName}" deleted!`)

    } catch (err) {
        console.error('Error deleting case:', err)
        alert('Error deleting case: ' + err.message)
    }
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

function showError(tableId, cols) {
    document.getElementById(tableId).innerHTML = `
        <tr>
            <td colspan="${cols}"
                style="text-align:center;
                       color:#ef4444;
                       padding:20px;">
                <i class="fas fa-triangle-exclamation"></i>
                Error loading data!
            </td>
        </tr>`
}

function showSuccess(message) {
    const div = document.createElement('div')
    div.style.cssText = `
        position:fixed;
        top:20px;
        right:20px;
        background:#10b981;
        color:white;
        padding:15px 25px;
        border-radius:10px;
        font-size:14px;
        font-weight:600;
        z-index:9999;
        animation:slideInLeft 0.3s ease;
        box-shadow:0 5px 20px rgba(16,185,129,0.3);`
    div.textContent = '✓ ' + message
    document.body.appendChild(div)
    setTimeout(() => div.remove(), 3000)
}

// ============================================
// INITIALIZE
// ============================================
loadCases()
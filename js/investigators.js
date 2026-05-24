// ============================================
// INVESTIGATORS PAGE - COMPLETE FIXED VERSION
// Crime Investigation Tracking System
// ============================================

import { supabase }          from './supabase.js'
import { checkAuth, logout } from './auth.js'

const user = checkAuth()
if (user) document.getElementById('userRole').textContent = user.role

window.handleLogout = function() { logout() }

let allInvestigators = []
let departments      = []

// ============================================
// LOAD INVESTIGATORS
// ============================================
async function loadInvestigators() {
    try {
        // Load investigators with department
        const { data: invData, error: invError } = await supabase
            .from('investigator')
            .select(`
                *,
                department ( dept_id, dept_name, location )
            `)
            .order('full_name')

        if (invError) throw invError

        // Load crime cases separately
        const { data: casesData } = await supabase
            .from('crime_case')
            .select('case_id, case_status, crime_type, date_opened, badge_number')

        // Attach cases to each investigator manually
        allInvestigators = (invData || []).map(inv => ({
            ...inv,
            crime_case: (casesData || []).filter(
                c => c.badge_number === inv.badge_number
            )
        }))

        document.getElementById('totalCount').textContent = allInvestigators.length
        buildDeptTabs()
        renderInvestigators(allInvestigators)

    } catch (err) {
        console.error('Error loading investigators:', err)
        showTableError('investigatorsTable', 8)
    }
}

// ============================================
// BUILD DEPARTMENT TABS
// ============================================
function buildDeptTabs() {
    const depts = [...new Set(
        allInvestigators
            .map(i => i.department?.dept_name)
            .filter(Boolean)
    )]

    const container = document.getElementById('deptTabs')

    // Rebuild all tabs fresh
    container.innerHTML = `
        <button class="filter-tab active"
            onclick="filterByDept('all', this)">
            All
        </button>`

    depts.forEach(dept => {
        const btn = document.createElement('button')
        btn.className   = 'filter-tab'
        btn.textContent = dept
        btn.onclick     = function() { filterByDept(dept, this) }
        container.appendChild(btn)
    })
}

// ============================================
// RENDER TABLE
// ============================================
function renderInvestigators(list) {
    const tbody = document.getElementById('investigatorsTable')

    if (!list || list.length === 0) {
        tbody.innerHTML = `
            <tr><td colspan="8">
                <div class="empty-state">
                    <i class="fas fa-user-tie"></i>
                    <p>No investigators found</p>
                </div>
            </td></tr>`
        return
    }

    tbody.innerHTML = list.map(inv => {
        const totalCases  = inv.crime_case?.length || 0
        const activeCases = inv.crime_case?.filter(
            c => c.case_status === 'Open' || c.case_status === 'Active'
        ).length || 0

        // Use data-badge attribute to avoid quote issues
        return `
        <tr>
            <td>
                <span class="badge badge-info">
                    ${inv.badge_number}
                </span>
            </td>
            <td style="color:white;font-weight:600;">
                ${inv.full_name}
            </td>
            <td>${getRankBadge(inv.rank)}</td>
            <td>${inv.specialization || '—'}</td>
            <td>${inv.department?.dept_name || '—'}</td>
            <td>${inv.contact_number || '—'}</td>
            <td>
                <span style="color:white;font-weight:600;">
                    ${totalCases}
                </span>
                <span style="color:var(--text-muted);font-size:11px;">
                    (${activeCases} active)
                </span>
            </td>
            <td>
                <div style="display:flex;gap:6px;">
                    <button
                        class="btn btn-secondary btn-sm"
                        data-badge="${inv.badge_number}"
                        onclick="handleView(this)"
                        title="View Profile">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button
                        class="btn btn-danger btn-sm"
                        data-badge="${inv.badge_number}"
                        onclick="handleDelete(this)"
                        title="Delete">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>`
    }).join('')
}

// ============================================
// HANDLE VIEW & DELETE
// Uses data-badge to safely get badge number
// ============================================
window.handleView = function(btn) {
    const badge = btn.getAttribute('data-badge')
    viewInvestigator(badge)
}

window.handleDelete = function(btn) {
    const badge = btn.getAttribute('data-badge')
    deleteInvestigator(badge)
}

// ============================================
// FILTER BY DEPARTMENT
// ============================================
window.filterByDept = function(dept, btn) {
    document.querySelectorAll('.filter-tab')
        .forEach(t => t.classList.remove('active'))
    btn.classList.add('active')

    if (dept === 'all') {
        renderInvestigators(allInvestigators)
    } else {
        renderInvestigators(
            allInvestigators.filter(
                i => i.department?.dept_name === dept
            )
        )
    }
}

// ============================================
// SEARCH
// ============================================
window.searchInvestigators = function() {
    const q = document.getElementById('searchInput').value.toLowerCase()
    renderInvestigators(allInvestigators.filter(i =>
        i.full_name.toLowerCase().includes(q)         ||
        i.badge_number.toLowerCase().includes(q)      ||
        (i.specialization &&
            i.specialization.toLowerCase().includes(q))  ||
        (i.rank &&
            i.rank.toLowerCase().includes(q))            ||
        (i.department?.dept_name &&
            i.department.dept_name.toLowerCase().includes(q))
    ))
}

// ============================================
// VIEW INVESTIGATOR - FIXED
// Uses maybeSingle() instead of single()
// ============================================
async function viewInvestigator(badge) {
    try {
        // Clean badge number - remove any stray quotes
        const cleanBadge = badge.replace(/['"]/g, '').trim()

        console.log('Opening profile for badge:', cleanBadge)

        // maybeSingle() won't crash if 0 rows found
        const { data: inv, error } = await supabase
            .from('investigator')
            .select(`
                *,
                department ( dept_name, location )
            `)
            .eq('badge_number', cleanBadge)
            .maybeSingle()

        if (error) throw error

        // If not found
        if (!inv) {
            alert(
                `Investigator not found!\n\n` +
                `Badge: "${cleanBadge}"\n\n` +
                `The badge number may be corrupted.\n` +
                `Please delete and re-add this investigator.`
            )
            return
        }

        // Load assigned cases separately
        const { data: cases } = await supabase
            .from('crime_case')
            .select('case_id, crime_type, case_status, date_opened')
            .eq('badge_number', cleanBadge)
            .order('date_opened', { ascending: false })

        const totalCases  = cases?.length || 0
        const closedCases = cases?.filter(
            c => c.case_status === 'Closed'
        ).length || 0
        const activeCases = cases?.filter(
            c => c.case_status === 'Open' ||
                 c.case_status === 'Active'
        ).length || 0

        // Build cases HTML
        const casesHtml = cases?.length
            ? cases.map(c => `
                <div style="
                    display:flex;
                    align-items:center;
                    gap:10px;
                    padding:10px 12px;
                    background:var(--secondary);
                    border-radius:8px;
                    margin-bottom:8px;
                    border-left:3px solid var(--highlight);
                ">
                    <span style="
                        color:white;
                        font-weight:700;
                        min-width:35px;
                        font-size:14px;">
                        #${c.case_id}
                    </span>
                    <span style="
                        color:var(--text-secondary);
                        font-size:13px;
                        flex:1;">
                        ${c.crime_type}
                    </span>
                    ${getStatusBadge(c.case_status)}
                    <span style="
                        color:var(--text-muted);
                        font-size:11px;">
                        ${formatDate(c.date_opened)}
                    </span>
                </div>`).join('')
            : `<div style="
                text-align:center;
                padding:25px;
                color:var(--text-muted);
                background:var(--secondary);
                border-radius:8px;
                border:1px dashed var(--card-border);">
                <i class="fas fa-folder-open"
                   style="font-size:28px;
                          margin-bottom:10px;
                          display:block;
                          opacity:0.3;">
                </i>
                <p style="font-size:13px;">
                    No cases assigned yet
                </p>
               </div>`

        // Build modal content
        document.getElementById('viewModalBody').innerHTML = `

            <!-- Stats Row -->
            <div style="
                display:grid;
                grid-template-columns:repeat(3,1fr);
                gap:10px;
                margin-bottom:20px;">

                <div style="
                    text-align:center;
                    padding:15px;
                    background:var(--secondary);
                    border-radius:10px;
                    border:1px solid var(--card-border);">
                    <p style="
                        font-size:28px;
                        font-weight:800;
                        color:white;
                        line-height:1;">
                        ${totalCases}
                    </p>
                    <p style="
                        font-size:11px;
                        color:var(--text-muted);
                        margin-top:6px;">
                        Total Cases
                    </p>
                </div>

                <div style="
                    text-align:center;
                    padding:15px;
                    background:var(--secondary);
                    border-radius:10px;
                    border:1px solid var(--card-border);">
                    <p style="
                        font-size:28px;
                        font-weight:800;
                        color:#10b981;
                        line-height:1;">
                        ${closedCases}
                    </p>
                    <p style="
                        font-size:11px;
                        color:var(--text-muted);
                        margin-top:6px;">
                        Closed
                    </p>
                </div>

                <div style="
                    text-align:center;
                    padding:15px;
                    background:var(--secondary);
                    border-radius:10px;
                    border:1px solid var(--card-border);">
                    <p style="
                        font-size:28px;
                        font-weight:800;
                        color:#f59e0b;
                        line-height:1;">
                        ${activeCases}
                    </p>
                    <p style="
                        font-size:11px;
                        color:var(--text-muted);
                        margin-top:6px;">
                        Active
                    </p>
                </div>

            </div>

            <!-- Details Grid -->
            <div class="detail-grid">

                <div class="detail-item">
                    <label>Badge Number</label>
                    <p>
                        <span class="badge badge-info">
                            ${inv.badge_number}
                        </span>
                    </p>
                </div>

                <div class="detail-item">
                    <label>Full Name</label>
                    <p style="color:white;font-weight:600;">
                        ${inv.full_name}
                    </p>
                </div>

                <div class="detail-item">
                    <label>Rank</label>
                    <p>${getRankBadge(inv.rank)}</p>
                </div>

                <div class="detail-item">
                    <label>Specialization</label>
                    <p>${inv.specialization || '—'}</p>
                </div>

                <div class="detail-item">
                    <label>Department</label>
                    <p>${inv.department?.dept_name || '—'}</p>
                </div>

                <div class="detail-item">
                    <label>Dept Location</label>
                    <p>${inv.department?.location || '—'}</p>
                </div>

                <div class="detail-item">
                    <label>Contact Number</label>
                    <p>${inv.contact_number || '—'}</p>
                </div>

                <div class="detail-item">
                    <label>Hire Date</label>
                    <p>${formatDate(inv.hire_date)}</p>
                </div>

            </div>

            <!-- Cases Section -->
            <div style="margin-top:20px;">
                <div style="
                    display:flex;
                    align-items:center;
                    gap:8px;
                    margin-bottom:12px;">
                    <i class="fas fa-folder-open"
                       style="color:var(--highlight);"></i>
                    <span style="
                        font-size:11px;
                        color:var(--text-muted);
                        text-transform:uppercase;
                        letter-spacing:0.5px;
                        font-weight:700;">
                        Assigned Cases
                    </span>
                    <span class="badge badge-info">
                        ${totalCases}
                    </span>
                </div>
                ${casesHtml}
            </div>`

        document.getElementById('viewModal').classList.add('active')

    } catch (err) {
        console.error('Error viewing investigator:', err)
        alert('Error loading investigator details: ' + err.message)
    }
}

window.closeViewModal = function() {
    document.getElementById('viewModal').classList.remove('active')
}

// ============================================
// ADD MODAL
// ============================================
window.openAddModal = async function() {
    const { data: depts, error } = await supabase
        .from('department')
        .select('dept_id, dept_name')
        .order('dept_name')

    if (error) console.warn('Dept load error:', error)

    departments = depts || []
    const select = document.getElementById('deptSelect')
    select.innerHTML = '<option value="">Select Department</option>'
    departments.forEach(d => {
        select.innerHTML +=
            `<option value="${d.dept_id}">${d.dept_name}</option>`
    })

    document.getElementById('addModal').classList.add('active')
}

window.closeAddModal = function() {
    document.getElementById('addModal').classList.remove('active')
    document.getElementById('addInvestigatorForm').reset()
}

// ============================================
// ADD INVESTIGATOR
// ============================================
window.addInvestigator = async function() {
    // Sanitize badge — strip quotes and spaces
    const badge   = document.getElementById('badgeNumber')
                        .value.trim().replace(/['"]/g, '')
    const name    = document.getElementById('fullName').value.trim()
    const rank    = document.getElementById('rank').value
    const spec    = document.getElementById('specialization').value.trim()
    const contact = document.getElementById('contactNumber').value.trim()
    const hireDate= document.getElementById('hireDate').value
    const deptId  = document.getElementById('deptSelect').value

    // Validation
    if (!badge || !name) {
        alert('Badge Number and Full Name are required!')
        return
    }

    if (!/^[A-Za-z0-9_-]+$/.test(badge)) {
        alert(
            'Badge number can only contain:\n' +
            'Letters, Numbers, Hyphens, Underscores\n\n' +
            'Example: B006 or DET-007'
        )
        return
    }

    try {
        const { error } = await supabase
            .from('investigator')
            .insert([{
                badge_number:   badge,
                full_name:      name,
                rank:           rank,
                specialization: spec      || null,
                contact_number: contact   || null,
                hire_date:      hireDate  || null,
                dept_id:        deptId ? parseInt(deptId) : null
            }])

        if (error) {
            // Duplicate badge number
            if (error.code === '23505') {
                alert(
                    `Badge "${badge}" already exists!\n` +
                    `Please use a different badge number.`
                )
            } else {
                throw error
            }
            return
        }

        closeAddModal()
        loadInvestigators()
        showSuccess('Investigator added successfully!')

    } catch (err) {
        console.error('Error adding investigator:', err)
        alert('Error: ' + (err.message || 'Failed to add'))
    }
}

// ============================================
// DELETE INVESTIGATOR
// ============================================
async function deleteInvestigator(badge) {
    // Clean badge
    const cleanBadge = badge.replace(/['"]/g, '').trim()

    if (!confirm(
        `Delete investigator "${cleanBadge}"?\n\n` +
        `Warning: Cannot delete if they have\n` +
        `crime cases assigned to them.`
    )) return

    try {
        const { error } = await supabase
            .from('investigator')
            .delete()
            .eq('badge_number', cleanBadge)

        if (error) {
            // Foreign key violation
            if (error.code === '23503') {
                alert(
                    'Cannot delete this investigator!\n\n' +
                    'They have crime cases assigned.\n' +
                    'Please reassign their cases first.'
                )
            } else {
                throw error
            }
            return
        }

        loadInvestigators()
        showSuccess('Investigator deleted successfully!')

    } catch (err) {
        console.error('Error deleting investigator:', err)
        alert('Error deleting: ' + err.message)
    }
}

// ============================================
// HELPERS
// ============================================
function getRankBadge(rank) {
    const map = {
        'Lead Detective':   'badge-danger',
        'Senior Detective': 'badge-warning',
        'Detective':        'badge-info',
        'Sergeant':         'badge-success',
        'Inspector':        'badge-purple',
    }
    const cls = map[rank] || 'badge-info'
    return `<span class="badge ${cls}">${rank || '—'}</span>`
}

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
        year:  'numeric',
        month: 'short',
        day:   'numeric'
    })
}

function showTableError(id, cols) {
    document.getElementById(id).innerHTML = `
        <tr><td colspan="${cols}"
            style="text-align:center;
                   color:#ef4444;
                   padding:20px;">
            Error loading data!
        </td></tr>`
}

function showSuccess(msg) {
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
    div.textContent = '✓ ' + msg
    document.body.appendChild(div)
    setTimeout(() => div.remove(), 3000)
}

// ============================================
// INIT
// ============================================
loadInvestigators()
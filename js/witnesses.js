// ============================================
// WITNESSES PAGE - COMPLETE WITH EDIT
// Crime Investigation Tracking System
// ============================================

import { supabase }          from './supabase.js'
import { checkAuth, logout } from './auth.js'

const user = checkAuth()
if (user) document.getElementById('userRole').textContent = user.role

window.handleLogout = function() { logout() }

let allWitnesses  = []
let editingWitness = null

// ============================================
// LOAD WITNESSES
// ============================================
async function loadWitnesses() {
    try {
        const { data, error } = await supabase
            .from('witness')
            .select(`
                *,
                witness_phone ( phone_number, phone_type ),
                witness_case  (
                    case_id,
                    crime_case ( crime_type, case_status )
                )
            `)
            .order('credibility_score', { ascending: false })

        if (error) throw error

        allWitnesses = data || []
        document.getElementById('totalCount').textContent = allWitnesses.length
        renderWitnesses(allWitnesses)

    } catch (err) {
        console.error('Error loading witnesses:', err)
        showTableError('witnessesTable', 7)
    }
}

// ============================================
// RENDER TABLE
// ============================================
function renderWitnesses(list) {
    const tbody = document.getElementById('witnessesTable')

    if (!list || list.length === 0) {
        tbody.innerHTML = `
            <tr><td colspan="7">
                <div class="empty-state">
                    <i class="fas fa-eye"></i>
                    <p>No witnesses found</p>
                </div>
            </td></tr>`
        return
    }

    tbody.innerHTML = list.map(w => {
        const phones = w.witness_phone?.length
            ? w.witness_phone.map(p => p.phone_number).join(', ')
            : '—'
        const caseCount = w.witness_case?.length || 0

        return `
        <tr>
            <td>#${w.witness_id}</td>
            <td style="color:white;font-weight:600;">${w.name}</td>
            <td>${getCredibilityBadge(w.credibility_score)}</td>
            <td>${phones}</td>
            <td>
                <span class="badge badge-info">
                    ${caseCount} Case${caseCount !== 1 ? 's' : ''}
                </span>
            </td>
            <td>${w.statement_reference || '—'}</td>
            <td>
                <div style="display:flex;gap:6px;">
                    <button class="btn btn-secondary btn-sm"
                        data-id="${w.witness_id}"
                        onclick="handleView(this)"
                        title="View Profile">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="btn btn-primary btn-sm"
                        data-id="${w.witness_id}"
                        onclick="handleEdit(this)"
                        title="Edit Witness"
                        style="background:linear-gradient(
                            135deg,#3b82f6,#1d4ed8);">
                        <i class="fas fa-pen"></i>
                    </button>
                    <button class="btn btn-danger btn-sm"
                        data-id="${w.witness_id}"
                        data-name="${w.name}"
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
// SAFE HANDLERS
// ============================================
window.handleView = function(btn) {
    viewWitness(parseInt(btn.getAttribute('data-id')))
}

window.handleEdit = function(btn) {
    openEditModal(parseInt(btn.getAttribute('data-id')))
}

window.handleDelete = function(btn) {
    const id   = parseInt(btn.getAttribute('data-id'))
    const name = btn.getAttribute('data-name')
    deleteWitness(id, name)
}

// ============================================
// FILTER
// ============================================
window.filterWitnesses = function(level, btn) {
    document.querySelectorAll('.filter-tab')
        .forEach(t => t.classList.remove('active'))
    btn.classList.add('active')

    const ranges = {
        high:   [8, 10],
        medium: [5, 7],
        low:    [1, 4]
    }

    if (level === 'all') {
        renderWitnesses(allWitnesses)
    } else {
        const [min, max] = ranges[level]
        renderWitnesses(allWitnesses.filter(w =>
            w.credibility_score >= min &&
            w.credibility_score <= max
        ))
    }
}

// ============================================
// SEARCH
// ============================================
window.searchWitnesses = function() {
    const q = document.getElementById('searchInput').value.toLowerCase()
    renderWitnesses(allWitnesses.filter(w =>
        w.name.toLowerCase().includes(q) ||
        (w.statement_reference &&
            w.statement_reference.toLowerCase().includes(q)) ||
        w.witness_phone?.some(p => p.phone_number.includes(q)) ||
        w.witness_case?.some(wc =>
            wc.crime_case?.crime_type?.toLowerCase().includes(q)
        )
    ))
}

// ============================================
// VIEW WITNESS
// ============================================
async function viewWitness(id) {
    try {
        const { data: w, error } = await supabase
            .from('witness')
            .select(`
                *,
                witness_phone ( phone_number, phone_type ),
                witness_case  (
                    case_id,
                    crime_case ( crime_type, case_status )
                )
            `)
            .eq('witness_id', id)
            .maybeSingle()

        if (error) throw error
        if (!w) { alert('Witness not found!'); return }

        const phonesHtml = w.witness_phone?.length
            ? w.witness_phone.map(p => `
                <span class="badge badge-info" style="margin:2px;">
                    <i class="fas fa-phone"
                       style="font-size:9px;margin-right:4px;"></i>
                    ${p.phone_number}
                    <span style="opacity:0.7;">(${p.phone_type})</span>
                </span>`).join('')
            : '—'

        const casesHtml = w.witness_case?.length
            ? w.witness_case.map(wc => `
                <div style="
                    display:flex;align-items:center;gap:10px;
                    padding:10px 12px;
                    background:var(--secondary);
                    border-radius:8px;
                    margin-bottom:8px;
                    border-left:3px solid var(--highlight);
                ">
                    <span style="color:white;font-weight:700;
                                 min-width:35px;">
                        #${wc.case_id}
                    </span>
                    <span style="color:var(--text-secondary);
                                 font-size:13px;flex:1;">
                        ${wc.crime_case?.crime_type || '—'}
                    </span>
                    ${getStatusBadge(wc.crime_case?.case_status)}
                </div>`).join('')
            : `<div style="
                text-align:center;padding:20px;
                color:var(--text-muted);
                background:var(--secondary);
                border-radius:8px;
                border:1px dashed var(--card-border);">
                <i class="fas fa-eye"
                   style="font-size:24px;margin-bottom:8px;
                          display:block;opacity:0.3;"></i>
                <p>No cases linked</p>
               </div>`

        const score    = w.credibility_score || 0
        const barColor = score >= 8
            ? '#10b981' : score >= 5
            ? '#f59e0b' : '#ef4444'

        document.getElementById('viewModalBody').innerHTML = `
            <div class="detail-grid">
                <div class="detail-item">
                    <label>Witness ID</label>
                    <p>#${w.witness_id}</p>
                </div>
                <div class="detail-item">
                    <label>Full Name</label>
                    <p style="color:white;font-weight:600;">${w.name}</p>
                </div>
                <div class="detail-item detail-full">
                    <label>Credibility Score</label>
                    <div style="margin-top:8px;">
                        <div style="display:flex;align-items:center;gap:10px;">
                            <div style="
                                flex:1;height:10px;
                                background:var(--card-border);
                                border-radius:5px;overflow:hidden;">
                                <div style="
                                    width:${score * 10}%;height:100%;
                                    background:${barColor};
                                    border-radius:5px;
                                    transition:width 0.8s ease;">
                                </div>
                            </div>
                            <span style="
                                color:white;font-weight:700;
                                font-size:16px;min-width:50px;">
                                ${score}/10
                            </span>
                        </div>
                    </div>
                </div>
                <div class="detail-item">
                    <label>Statement Reference</label>
                    <p>${w.statement_reference || '—'}</p>
                </div>
                <div class="detail-item detail-full">
                    <label>Phone Numbers</label>
                    <div style="margin-top:5px;">${phonesHtml}</div>
                </div>
            </div>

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
                            ${w.witness_case?.length || 0}
                        </span>
                    </div>
                    <button class="btn btn-primary btn-sm"
                        onclick="closeViewModal();openEditModal(${w.witness_id})">
                        <i class="fas fa-pen"></i> Edit Witness
                    </button>
                </div>
                ${casesHtml}
            </div>`

        document.getElementById('viewModal').classList.add('active')

    } catch (err) {
        console.error('Error viewing witness:', err)
        alert('Error: ' + err.message)
    }
}

window.closeViewModal = function() {
    document.getElementById('viewModal').classList.remove('active')
}

// ============================================
// OPEN EDIT MODAL
// ============================================
window.openEditModal = async function(id) {
    const wid = parseInt(id)

    // Find witness in local array
    editingWitness = allWitnesses.find(w => w.witness_id === wid)

    if (!editingWitness) {
        alert('Witness not found! Please refresh.')
        return
    }

    // Populate basic fields
    document.getElementById('editWitnessName').value =
        editingWitness.name || ''

    document.getElementById('editCredibilityScore').value =
        editingWitness.credibility_score || ''

    document.getElementById('editStatementRef').value =
        editingWitness.statement_reference || ''

    // Update title
    document.getElementById('editModalTitle').textContent =
        `Edit Witness — ${editingWitness.name}`

    // Show current case links with UNLINK buttons
    buildCurrentCaseLinks(editingWitness)

    // Load all cases for dropdown
    // Filter out already linked ones
    const linkedIds = editingWitness.witness_case?.map(wc => wc.case_id) || []

    const { data: cases } = await supabase
        .from('crime_case')
        .select('case_id, crime_type, case_status')
        .order('case_id')

    const select = document.getElementById('editCaseLink')
    select.innerHTML = '<option value="">-- Select Case to Add --</option>'

    cases?.forEach(c => {
        const isLinked = linkedIds.includes(c.case_id)
        const icon = {
            'Open':   '🔴',
            'Active': '🟡',
            'Closed': '🟢'
        }[c.case_status] || '⚪'

        select.innerHTML += `
            <option value="${c.case_id}" ${isLinked ? 'disabled' : ''}>
                ${isLinked ? '✓ ' : ''}
                ${icon} #${c.case_id} — ${c.crime_type}
                ${isLinked ? '(linked)' : ''}
            </option>`
    })

    document.getElementById('editModal').classList.add('active')
}

// ============================================
// BUILD CURRENT CASE LINKS
// Shows linked cases with Unlink buttons
// ============================================
function buildCurrentCaseLinks(witness) {
    const container = document.getElementById('currentCaseLinks')

    if (!witness.witness_case?.length) {
        container.innerHTML = `
            <p style="
                color:var(--text-muted);
                font-size:13px;
                padding:10px;
                background:var(--secondary);
                border-radius:8px;
                text-align:center;">
                No cases linked yet
            </p>`
        return
    }

    container.innerHTML = witness.witness_case.map(wc => `
        <div style="
            display:flex;align-items:center;gap:10px;
            padding:8px 12px;
            background:var(--secondary);
            border-radius:8px;
            margin-bottom:6px;
            border-left:3px solid var(--highlight);
        ">
            <span style="color:white;font-weight:700;min-width:30px;">
                #${wc.case_id}
            </span>
            <span style="color:var(--text-secondary);font-size:13px;flex:1;">
                ${wc.crime_case?.crime_type || '—'}
            </span>
            ${getStatusBadge(wc.crime_case?.case_status)}
            <button
                class="btn btn-danger btn-sm"
                data-caseid="${wc.case_id}"
                onclick="unlinkCase(this)"
                title="Unlink this case"
                style="padding:4px 8px;font-size:11px;">
                <i class="fas fa-unlink"></i>
                Unlink
            </button>
        </div>`).join('')
}

// ============================================
// UNLINK CASE from witness (inside edit modal)
// ============================================
window.unlinkCase = async function(btn) {
    if (!editingWitness) return

    const caseId = parseInt(btn.getAttribute('data-caseid'))

    if (!confirm(`Unlink Case #${caseId} from this witness?`)) return

    try {
        const { error } = await supabase
            .from('witness_case')
            .delete()
            .eq('witness_id', editingWitness.witness_id)
            .eq('case_id', caseId)

        if (error) throw error

        // Update local data
        editingWitness.witness_case = editingWitness.witness_case.filter(
            wc => wc.case_id !== caseId
        )

        // Refresh the links display
        buildCurrentCaseLinks(editingWitness)

        // Refresh the case dropdown
        await openEditModal(editingWitness.witness_id)

        showSuccess(`Case #${caseId} unlinked!`)

    } catch (err) {
        console.error('Error unlinking case:', err)
        alert('Error unlinking: ' + err.message)
    }
}

window.closeEditModal = function() {
    document.getElementById('editModal').classList.remove('active')
    editingWitness = null
}

// ============================================
// SAVE WITNESS EDIT
// ============================================
window.saveWitnessEdit = async function() {
    if (!editingWitness) {
        alert('No witness selected!')
        return
    }

    const wid   = editingWitness.witness_id
    const name  = document.getElementById('editWitnessName').value.trim()
    const score = parseInt(document.getElementById('editCredibilityScore').value) || null
    const ref   = document.getElementById('editStatementRef').value.trim()
    const newCaseId = document.getElementById('editCaseLink').value

    if (!name) {
        alert('Name is required!')
        return
    }

    try {
        // Step 1: Update witness info
        const { error: updateError } = await supabase
            .from('witness')
            .update({
                name:                name,
                credibility_score:   score,
                statement_reference: ref || null
            })
            .eq('witness_id', wid)

        if (updateError) throw updateError

        // Step 2: Link to new case if selected
        if (newCaseId) {
            // Check not already linked
            const alreadyLinked = editingWitness.witness_case?.some(
                wc => wc.case_id === parseInt(newCaseId)
            )

            if (!alreadyLinked) {
                const { error: linkError } = await supabase
                    .from('witness_case')
                    .insert([{
                        witness_id: wid,
                        case_id:    parseInt(newCaseId)
                    }])

                if (linkError) {
                    // Duplicate — already linked
                    if (linkError.code === '23505') {
                        console.warn('Already linked to this case')
                    } else {
                        throw linkError
                    }
                }
            }
        }

        closeEditModal()
        await loadWitnesses()
        showSuccess(`Witness "${name}" updated successfully!`)

    } catch (err) {
        console.error('Error saving witness:', err)
        alert('Error saving: ' + err.message)
    }
}

// ============================================
// ADD MODAL
// ============================================
window.openAddModal = async function() {
    const { data: cases } = await supabase
        .from('crime_case')
        .select('case_id, crime_type, case_status')
        .order('case_id')

    const select = document.getElementById('caseLink')
    select.innerHTML = '<option value="">-- No Case --</option>'
    cases?.forEach(c => {
        const icon = {
            'Open':   '🔴',
            'Active': '🟡',
            'Closed': '🟢'
        }[c.case_status] || '⚪'
        select.innerHTML += `
            <option value="${c.case_id}">
                ${icon} #${c.case_id} — ${c.crime_type}
            </option>`
    })

    document.getElementById('addModal').classList.add('active')
}

window.closeAddModal = function() {
    document.getElementById('addModal').classList.remove('active')
    document.getElementById('addWitnessForm').reset()
}

// ============================================
// ADD WITNESS
// ============================================
window.addWitness = async function() {
    const name      = document.getElementById('witnessName').value.trim()
    const score     = parseInt(document.getElementById('credibilityScore').value) || null
    const phone     = document.getElementById('phoneNumber').value.trim()
    const phoneType = document.getElementById('phoneType').value
    const stmtRef   = document.getElementById('statementRef').value.trim()
    const caseId    = document.getElementById('caseLink').value

    if (!name) { alert('Name is required!'); return }

    try {
        // Step 1: Insert witness
        const { data: newWitness, error } = await supabase
            .from('witness')
            .insert([{
                name:                name,
                credibility_score:   score,
                statement_reference: stmtRef || null
            }])
            .select()
            .single()

        if (error) throw error

        const wid = newWitness.witness_id

        // Step 2: Add phone
        if (phone) {
            await supabase.from('witness_phone').insert([{
                witness_id:   wid,
                phone_number: phone,
                phone_type:   phoneType
            }])
        }

        // Step 3: Link to case
        if (caseId) {
            await supabase.from('witness_case').insert([{
                witness_id: wid,
                case_id:    parseInt(caseId)
            }])
        }

        closeAddModal()
        await loadWitnesses()
        showSuccess('Witness added successfully!')

    } catch (err) {
        console.error('Error adding witness:', err)
        alert('Error: ' + err.message)
    }
}

// ============================================
// DELETE WITNESS — cascade delete links first
// ============================================
async function deleteWitness(id, name) {
    if (!confirm(
        `Delete witness "${name}"?\n\n` +
        `This will also remove all linked cases\n` +
        `and phone numbers.`
    )) return

    try {
        // Step 1: Delete witness_case links
        await supabase
            .from('witness_case')
            .delete()
            .eq('witness_id', id)

        // Step 2: Delete witness_phone records
        await supabase
            .from('witness_phone')
            .delete()
            .eq('witness_id', id)

        // Step 3: Delete the witness
        const { error } = await supabase
            .from('witness')
            .delete()
            .eq('witness_id', id)

        if (error) throw error

        await loadWitnesses()
        showSuccess(`Witness "${name}" deleted!`)

    } catch (err) {
        console.error('Error deleting witness:', err)
        alert('Error deleting: ' + err.message)
    }
}

// ============================================
// HELPERS
// ============================================
function getCredibilityBadge(score) {
    if (!score) return '<span class="badge badge-info">—</span>'
    const starCount = Math.round(score / 2)
    const stars = '★'.repeat(starCount) + '☆'.repeat(5 - starCount)
    if (score >= 8)
        return `<span class="badge badge-success">${stars} ${score}/10</span>`
    if (score >= 5)
        return `<span class="badge badge-warning">${stars} ${score}/10</span>`
    return `<span class="badge badge-danger">${stars} ${score}/10</span>`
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
loadWitnesses()
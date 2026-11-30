import { clone, clampWeight, weightOf, memberships, addStudents, removeStudents, groupStudents, ungroupStudents, deactivateProject, reorderProject, workloadGroups, AutosaveQueue } from './core.mjs';

const $ = id => document.getElementById(id);
const endpoint = location.pathname.replace(/\/view\.html\/?$/, '');
const routeParts = endpoint.split('/').filter(Boolean);
const course = routeParts.at(-2) || '';
const semester = routeParts.at(-1) || '';
const state = { board: null, canEdit: false, publicView: false, queue: null, history: [], selected: new Set(), anchor: null, view: 'projects', fitWidth: false, pageSize: 3, pages: { projects: 0, workload: 0 }, panesCollapsed: false, drag: null, loading: false, loadError: null, showRoles: new Set(), showDetails: new Set(), showWeights: new Set(), dragging: false };
let dragPreview = null;
const nativeDragImage = document.createElement('canvas');
nativeDragImage.width = nativeDragImage.height = 1;
$('course-label').textContent = `${course} / ${semester}`;
$('login').href = `/teacher?next=${encodeURIComponent(`/class/${course}/${semester}/groups`)}`;

function element(tag, className = '', text = '') {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== '') node.textContent = text;
    return node;
}
function button(text, label, handler, className = '') {
    const node = element('button', className, text);
    node.type = 'button';
    if (label) node.setAttribute('aria-label', label);
    node.addEventListener('click', handler);
    return node;
}
function announce(message) { $('announcement').textContent = message; }
function canEdit() { return state.canEdit && !state.publicView; }
function keyFor(item) { return `${item.studentId}:${item.projectId}`; }
function activeProjects() { return state.board.projects.filter(project => project.active); }
function studentById(id) { return state.board.students.find(student => student.id === id); }
function visibleStudents() {
    const query = $('search').value.trim().toLocaleLowerCase();
    return state.board.students.filter(student => student.name.toLocaleLowerCase().includes(query));
}
function mutate(change, message = '', rerender = true) {
    if (!canEdit() || !state.board) return;
    const previous = clone(state.board);
    const next = change(clone(state.board));
    if (JSON.stringify(previous) === JSON.stringify(next)) return;
    state.history.push(previous);
    if (state.history.length > 60) state.history.shift();
    state.board = next;
    state.queue.update(next);
    if (rerender) render();
    if (message) announce(message);
}
function editProject(projectId, field, value, rerender = true) {
    mutate(board => { board.projects.find(project => project.id === projectId)[field] = value; return board; }, '', rerender);
}
function editAssignment(item, field, value, rerender = true) {
    mutate(board => { const current = board.assignments.find(member => member.studentId === item.studentId && member.projectId === item.projectId); if (current) current[field] = value; return board; }, '', rerender);
}
function activate(projectId, beforeId = null) {
    mutate(board => reorderProject(board, projectId, beforeId), 'Project activated.');
}
function deactivate(projectId) {
    const project = state.board.projects.find(item => item.id === projectId);
    const count = state.board.assignments.filter(item => item.projectId === projectId).length;
    if (count && !window.confirm(`Move “${project.name}” back to Available projects? This removes its ${count} student assignment${count === 1 ? '' : 's'}. You can undo this.`)) return;
    mutate(board => deactivateProject(board, projectId), 'Project moved to Available projects.');
}
function assign(studentIds, projectId, sourceProjectId = null) {
    if (!studentIds.length) return;
    mutate(board => addStudents(board, studentIds, projectId, sourceProjectId), 'Student assignments updated.');
}
function remove(item) { mutate(board => removeStudents(board, [item.studentId], item.projectId), 'Student removed from project.'); }
function groupWith(studentIds, projectId, targetStudentId, sourceProjectId = null) {
    mutate(board => groupStudents(board, studentIds, projectId, targetStudentId, sourceProjectId), 'Students grouped.');
}

function updateStatus() {
    const queue = state.queue;
    const status = $('save-status');
    const error = state.loadError || queue?.error;
    status.dataset.state = error ? 'error' : queue?.saving || queue?.dirty ? 'pending' : 'saved';
    status.textContent = state.loading && !state.board ? 'Loading…' : error ? queue?.conflict ? 'Save conflict' : 'Could not save' : queue?.saving ? 'Saving…' : queue?.dirty ? 'Changes pending…' : canEdit() ? 'Saved' : 'Live view';
    if (state.loadError) status.textContent = 'Could not load';
    $('undo').hidden = !canEdit();
    $('undo').disabled = !state.history.length;
    $('retry').hidden = !(queue?.error && !queue.conflict && state.canEdit);
    $('reload').hidden = !(state.loadError || queue?.error);
    $('reload').disabled = Boolean(queue?.saving || state.loading);
    $('login').hidden = state.canEdit && error?.status !== 401 && error?.status !== 403;
    $('notice').hidden = !error;
    $('notice').textContent = queue?.conflict
        ? 'This board changed elsewhere. Your edits are still here. Reload to discard your edits and see the latest saved board.'
        : error ? `${error.message || 'Something went wrong.'}${queue?.dirty ? ' Your edits are still here. Retry saving, or reload to discard them.' : ''}` : '';
}

async function request(path, options = {}) {
    const response = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...options });
    let data;
    try { data = await response.json(); } catch { data = {}; }
    if (!response.ok) {
        const error = new Error(data.error || `Request failed (${response.status}).`);
        error.status = response.status;
        throw error;
    }
    if (!data.board || !Array.isArray(data.board.students) || !Array.isArray(data.board.projects) || !Array.isArray(data.board.assignments) || !Number.isInteger(data.revision)) throw new Error('The server returned an incomplete board.');
    return data;
}
function installBoard(data) {
    state.board = data.board;
    state.canEdit = data.canEdit === true;
    state.loadError = null;
    if (state.queue) state.queue.baseline(data.board, data.revision);
    else state.queue = new AutosaveQueue({
        board: data.board, revision: data.revision,
        request: (board, revision) => request(endpoint, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ board, revision }) }),
        onState: updateStatus,
        onAcknowledged: (result, unchanged) => {
            if (unchanged) state.board = result.board;
            if (result.canEdit !== state.canEdit) { state.canEdit = result.canEdit === true; render(); }
        },
    });
    render();
}
async function load({ discard = false, quiet = false } = {}) {
    if (state.loading || state.queue?.saving) return;
    if (state.queue?.dirty && !discard) return;
    if (discard && state.queue?.dirty && !window.confirm('Discard your unsaved changes and reload the saved board?')) return;
    const version = state.queue?.version;
    state.loading = true;
    if (!quiet) updateStatus();
    try {
        const data = await request(endpoint);
        // A poll must never replace edits started while its GET was in flight.
        if (state.queue && state.queue.version !== version) return;
        if (quiet && editing()) return;
        if (discard) { state.history = []; state.selected.clear(); }
        if (!state.board || discard || data.revision !== state.queue.revision || data.canEdit !== state.canEdit) {
            if (!discard) state.history = [];
            installBoard(data);
        }
        state.loadError = null;
    } catch (error) { if (!quiet || !state.board) state.loadError = error; }
    finally { state.loading = false; updateStatus(); }
}

function updateSelection() {
    document.querySelectorAll('.student-row').forEach(row => {
        const selected = state.selected.has(row.dataset.studentId);
        row.classList.toggle('selected', selected);
        row.querySelector('.student-select')?.setAttribute('aria-pressed', String(selected));
    });
    $('selection-count').textContent = `${state.selected.size} selected`;
    document.querySelectorAll('.add-selected').forEach(node => {
        node.disabled = !state.selected.size;
        node.textContent = state.selected.size ? `+ Add ${state.selected.size} selected` : '+ Add selected students';
    });
}
function selectStudent(id, event = {}) {
    if (!canEdit()) return;
    if (event.shiftKey && state.anchor) {
        const ids = visibleStudents().map(student => student.id);
        const from = ids.indexOf(state.anchor);
        const to = ids.indexOf(id);
        if (!event.ctrlKey && !event.metaKey) state.selected.clear();
        if (from >= 0 && to >= 0) ids.slice(Math.min(from, to), Math.max(from, to) + 1).forEach(value => state.selected.add(value));
        else state.selected.add(id);
    } else if (event.ctrlKey || event.metaKey) {
        if (state.selected.has(id)) state.selected.delete(id); else state.selected.add(id);
        state.anchor = id;
    } else {
        const wasOnlySelected = state.selected.size === 1 && state.selected.has(id);
        state.selected.clear();
        if (!wasOnlySelected) state.selected.add(id);
        state.anchor = id;
    }
    updateSelection();
}
function dragData(kind, id, projectId) {
    if (kind === 'student') {
        if (!state.selected.has(id)) { state.selected = new Set([id]); state.anchor = id; updateSelection(); }
        return { kind, studentIds: [...state.selected] };
    }
    return kind === 'member' ? { kind, studentIds: [id], projectId } : { kind, projectId: id };
}
function moveDragPreview(x, y) {
    if (!dragPreview) return;
    dragPreview.style.left = `${Math.max(8, Math.min(x + 12, innerWidth - dragPreview.offsetWidth - 8))}px`;
    dragPreview.style.top = `${Math.max(8, Math.min(y + 12, innerHeight - dragPreview.offsetHeight - 8))}px`;
}
function createDragPreview(node, data, x, y) {
    dragPreview?.remove();
    const source = node.closest('.student-row, .member, .project-card, .catalog-item');
    const preview = element('div', 'drag-preview');
    preview.setAttribute('aria-hidden', 'true');
    preview.inert = true;
    preview.style.width = `${Math.min(source.getBoundingClientRect().width, 360)}px`;
    if (data.studentIds?.length > 1) preview.append(element('div', 'drag-preview-count', `${data.studentIds.length} selected students`));
    const copy = source.cloneNode(true);
    copy.removeAttribute('id');
    copy.removeAttribute('data-drop');
    copy.querySelectorAll('[id], [data-drop]').forEach(item => { item.removeAttribute('id'); item.removeAttribute('data-drop'); });
    preview.append(copy);
    document.body.append(preview);
    dragPreview = preview;
    moveDragPreview(x, y);
    return preview;
}
function handle(kind, id, name, projectId) {
    const node = button('', `Drag ${name}`, event => {
        if (kind === 'student' && !state.dragging) selectStudent(id, event);
    }, 'handle');
    for (let i = 0; i < 6; i++) node.append(element('i'));
    node.draggable = true;
    node.addEventListener('dragstart', event => {
        state.drag = dragData(kind, id, projectId);
        state.dragging = true;
        event.dataTransfer.effectAllowed = kind === 'student' ? 'copy' : 'move';
        event.dataTransfer.setData('application/x-group-board', JSON.stringify(state.drag));
        event.dataTransfer.setData('text/plain', name);
        // Draw the complete card at the pointer instead of the browser's handle-only image.
        event.dataTransfer.setDragImage(nativeDragImage, 0, 0);
        createDragPreview(node, state.drag, event.clientX, event.clientY);
        node.classList.add('dragging');
    });
    node.addEventListener('dragend', clearDrag);
    node.addEventListener('pointerdown', event => touchDrag(event, node, kind, id, projectId));
    return node;
}
function clearDrag() {
    state.drag = null;
    dragPreview?.remove();
    dragPreview = null;
    document.querySelectorAll('.drop-hover,.dragging').forEach(node => node.classList.remove('drop-hover', 'dragging'));
    setTimeout(() => { state.dragging = false; }, 0);
}
function targetFor(node) {
    const target = node?.closest?.('[data-drop]');
    if (state.drag?.kind === 'project') {
        if (target?.dataset.drop === 'catalog-project') return target.closest('[data-drop="catalog"]');
        if (['member', 'member-group'].includes(target?.dataset.drop)) return target.closest('[data-drop="project"]');
    }
    return target;
}
function canDrop(target, data = state.drag) {
    if (!target || !data || !canEdit()) return false;
    return data.kind === 'project' ? ['project', 'active', 'catalog'].includes(target.dataset.drop)
        : ['project', 'catalog-project', 'member', 'member-group'].includes(target.dataset.drop) || (target.dataset.drop === 'roster' && data.kind === 'member');
}
function applyDrop(target, data) {
    if (!canDrop(target, data)) return;
    const zone = target.dataset.drop;
    if (data.kind === 'project') {
        if (zone === 'catalog') deactivate(data.projectId);
        else activate(data.projectId, zone === 'project' ? target.dataset.projectId : null);
    } else if (zone === 'member' || zone === 'member-group') {
        groupWith(data.studentIds, target.dataset.projectId, target.dataset.studentId, data.kind === 'member' ? data.projectId : null);
    } else if (zone === 'roster') {
        mutate(board => removeStudents(board, data.studentIds, data.projectId), 'Student removed from project.');
    } else assign(data.studentIds, target.dataset.projectId, data.kind === 'member' ? data.projectId : null);
}
document.addEventListener('dragover', event => {
    moveDragPreview(event.clientX, event.clientY);
    const target = targetFor(event.target);
    document.querySelectorAll('.drop-hover').forEach(node => node.classList.remove('drop-hover'));
    if (!canDrop(target)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = state.drag.kind === 'student' ? 'copy' : 'move';
    target.classList.add('drop-hover');
});
document.addEventListener('drop', event => {
    const target = targetFor(event.target);
    if (canDrop(target)) { event.preventDefault(); applyDrop(target, state.drag); }
    clearDrag();
});
document.addEventListener('dragend', clearDrag);
function touchDrag(event, node, kind, id, projectId) {
    if (event.pointerType === 'mouse' || !canEdit()) return;
    const start = { x: event.clientX, y: event.clientY };
    let ghost = null;
    let target = null;
    node.setPointerCapture(event.pointerId);
    const move = next => {
        if (!ghost && Math.hypot(next.clientX - start.x, next.clientY - start.y) < 7) return;
        if (!ghost) {
            state.drag = dragData(kind, id, projectId);
            state.dragging = true;
            ghost = createDragPreview(node, state.drag, next.clientX, next.clientY);
        }
        next.preventDefault();
        moveDragPreview(next.clientX, next.clientY);
        target = targetFor(document.elementFromPoint(next.clientX, next.clientY));
        document.querySelectorAll('.drop-hover').forEach(item => item.classList.remove('drop-hover'));
        if (canDrop(target)) target.classList.add('drop-hover');
    };
    const end = next => {
        node.removeEventListener('pointermove', move);
        node.removeEventListener('pointerup', end);
        node.removeEventListener('pointercancel', cancel);
        if (ghost) { next.preventDefault(); applyDrop(target, state.drag); ghost.remove(); }
        clearDrag();
    };
    const cancel = () => { ghost?.remove(); node.removeEventListener('pointermove', move); node.removeEventListener('pointerup', end); node.removeEventListener('pointercancel', cancel); clearDrag(); };
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', end);
    node.addEventListener('pointercancel', cancel);
}

function weightControl(value, label, change) {
    const wrapper = element('div', 'weight-control');
    wrapper.append(element('span', '', label));
    if (canEdit()) {
        const less = button('−', `Decrease ${label}`, () => change(clampWeight(value - .5)));
        less.disabled = value <= 0;
        wrapper.append(less);
    }
    const output = element('output', '', String(value));
    output.setAttribute('aria-label', label);
    wrapper.append(output);
    if (canEdit()) {
        const more = button('+', `Increase ${label}`, () => change(clampWeight(value + .5)));
        more.disabled = value >= 10;
        wrapper.append(more);
    }
    return wrapper;
}
function renderMember(item, project) {
    const student = studentById(item.studentId);
    if (!student) return element('div');
    const card = element('div', 'member');
    if (canEdit()) {
        card.dataset.drop = 'member';
        card.dataset.projectId = project.id;
        card.dataset.studentId = student.id;
    }
    const row = element('div', 'member-line');
    if (canEdit()) row.append(handle('member', student.id, student.name, project.id));
    row.append(element('span', 'member-name', student.name));
    if (canEdit()) row.append(button('×', `Remove ${student.name} from ${project.name}`, () => remove(item), 'remove'));
    card.append(row);
    const key = keyFor(item);
    if (canEdit() && (item.role || state.showRoles.has(key))) {
        const input = element('input', 'role-input');
        input.value = item.role || '';
        input.maxLength = 100;
        input.placeholder = 'Role (optional)';
        input.setAttribute('aria-label', `Role for ${student.name} in ${project.name}`);
        input.setAttribute('list', 'role-suggestions');
        input.dataset.roleKey = key;
        input.addEventListener('input', () => editAssignment(item, 'role', input.value, false));
        card.append(input);
    } else if (item.role) card.append(element('span', 'role-label', item.role));
    const options = element('div', 'member-options');
    if (canEdit() && !item.role && !state.showRoles.has(key)) options.append(button('+ role', `Add a role for ${student.name}`, () => {
        state.showRoles.add(key);
        renderProjects();
        const input = document.querySelector(`[data-role-key="${CSS.escape(key)}"]`);
        input?.focus({ preventScroll: true });
        input?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }, 'text-button'));
    if (weightOf(item.weight) !== 1 || (canEdit() && state.showWeights.has(key))) options.append(weightControl(weightOf(item.weight), 'Multiplier', value => editAssignment(item, 'weight', value)));
    else if (canEdit()) options.append(button('×1', `Adjust workload multiplier for ${student.name}`, () => { state.showWeights.add(key); renderProjects(); }, 'text-button'));
    if (options.childNodes.length) card.append(options);
    if (canEdit()) {
        const move = element('select', 'move-select');
        move.setAttribute('aria-label', `Move ${student.name} from ${project.name}`);
        move.append(new Option('Move to…', ''));
        for (const other of activeProjects()) if (other.id !== project.id) move.append(new Option(other.name, other.id));
        move.addEventListener('change', () => { if (move.value) assign([student.id], move.value, project.id); });
        if (activeProjects().length > 1) card.append(move);
        const partners = state.board.assignments.filter(other => other.projectId === project.id && other.studentId !== student.id && (!item.groupId || other.groupId !== item.groupId));
        if (partners.length) {
            const group = element('select', 'group-select');
            group.setAttribute('aria-label', `Group ${student.name} with another student in ${project.name}`);
            group.append(new Option('Group with…', ''));
            for (const other of partners) group.append(new Option(studentById(other.studentId).name, other.studentId));
            group.addEventListener('change', () => { if (group.value) groupWith([student.id], project.id, group.value); });
            card.append(group);
        }
    }
    return card;
}
function renderProject(project, index, projects) {
    const card = element('article', 'project-card');
    card.dataset.drop = 'project';
    card.dataset.projectId = project.id;
    const heading = element('div', 'card-heading');
    if (canEdit()) heading.append(handle('project', project.id, project.name));
    heading.append(element('h3', '', project.name));
    const members = state.board.assignments.filter(item => item.projectId === project.id);
    heading.append(element('span', 'member-total', `${members.length} student${members.length === 1 ? '' : 's'}`));
    card.append(heading);
    const controls = element('div', 'project-controls');
    controls.append(weightControl(weightOf(project.weight), 'Weight', value => editProject(project.id, 'weight', value)));
    if (canEdit()) controls.append(button(state.showDetails.has(project.id) ? '− details' : '+ details', `Toggle details for ${project.name}`, () => {
        if (state.showDetails.has(project.id)) state.showDetails.delete(project.id); else state.showDetails.add(project.id);
        renderProjects();
        if (state.showDetails.has(project.id)) {
            const input = document.querySelector(`[data-project-status="${CSS.escape(project.id)}"]`);
            input?.focus({ preventScroll: true });
            input?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
    }, 'text-button'));
    card.append(controls);
    if (canEdit() && state.showDetails.has(project.id)) {
        const details = element('div', 'project-details');
        for (const [field, title, type] of [['status', 'Status (optional)', 'text'], ['deliveryDate', 'Delivery date (optional)', 'date']]) {
            const label = element('label', '', title);
            const input = element('input');
            input.type = type;
            input.value = project[field] || '';
            if (field === 'status') { input.maxLength = 120; input.dataset.projectStatus = project.id; }
            input.setAttribute('aria-label', `${title} for ${project.name}`);
            input.addEventListener('input', () => editProject(project.id, field, input.value, false));
            label.append(input);
            details.append(label);
        }
        card.append(details);
    } else if (project.status || project.deliveryDate) {
        const meta = element('div', 'project-meta');
        if (project.status) meta.append(element('span', '', project.status));
        if (project.deliveryDate) meta.append(element('span', '', `Due ${project.deliveryDate}`));
        card.append(meta);
    }
    const list = element('div', 'members');
    const renderedGroups = new Set();
    for (const item of members) {
        if (!item.groupId) { list.append(renderMember(item, project)); continue; }
        if (renderedGroups.has(item.groupId)) continue;
        renderedGroups.add(item.groupId);
        const groupMembers = members.filter(member => member.groupId === item.groupId);
        const group = element('div', 'student-group');
        group.setAttribute('role', 'group');
        group.setAttribute('aria-label', `Group of ${groupMembers.length} students in ${project.name}`);
        if (canEdit()) {
            group.dataset.drop = 'member-group';
            group.dataset.projectId = project.id;
            group.dataset.studentId = item.studentId;
        }
        const groupHeading = element('div', 'group-heading');
        groupHeading.append(element('span', '', `Group · ${groupMembers.length}`));
        if (canEdit()) groupHeading.append(button('Ungroup', `Ungroup ${groupMembers.map(member => studentById(member.studentId).name).join(', ')} in ${project.name}`, () => mutate(board => ungroupStudents(board, project.id, item.groupId), 'Students ungrouped.'), 'text-button'));
        group.append(groupHeading, ...groupMembers.map(member => renderMember(member, project)));
        list.append(group);
    }
    if (!members.length) list.append(element('p', 'empty', canEdit() ? 'Drop students here, or select names below and add them.' : 'No students assigned yet.'));
    card.append(list);
    if (canEdit()) {
        card.append(button('+ Add selected students', `Add selected students to ${project.name}`, () => assign([...state.selected], project.id), 'add-selected'));
        const footer = element('div', 'project-footer');
        const order = element('div', 'order-tools');
        const left = button('←', `Move ${project.name} left`, () => mutate(board => reorderProject(board, project.id, projects[index - 1]?.id)));
        left.disabled = index === 0;
        const right = button('→', `Move ${project.name} right`, () => mutate(board => reorderProject(board, project.id, projects[index + 2]?.id || null)));
        right.disabled = index === projects.length - 1;
        order.append(left, right);
        footer.append(order, button('Put away', `Move ${project.name} to Available projects`, () => deactivate(project.id), 'text-button'));
        card.append(footer);
    }
    return card;
}
function renderProjects() {
    const projects = activeProjects();
    const scroll = $('projects').scrollLeft;
    const cardScrolls = new Map([...$('projects').querySelectorAll('.project-card')].map(card => [card.dataset.projectId, card.scrollTop]));
    $('projects').replaceChildren(...projects.map((project, index) => renderProject(project, index, projects)));
    if (!projects.length) $('projects').append(element('p', 'empty', canEdit() ? 'Drag a project up from Available projects to get started.' : 'Projects will appear here when they are activated.'));
    $('projects').querySelectorAll('.project-card').forEach(card => { card.scrollTop = cardScrolls.get(card.dataset.projectId) || 0; });
    $('projects').scrollLeft = scroll;
    updateSelection();
    updatePagination();
}
function renderWorkload() {
    const scroll = $('workload').scrollLeft;
    $('workload').replaceChildren();
    for (const group of workloadGroups(state.board)) {
        const column = element('section', 'workload-column');
        const heading = element('div', 'workload-heading');
        heading.append(element('h3', '', `${group.total} weight`), element('span', '', `${group.students.length} student${group.students.length === 1 ? '' : 's'}`));
        column.append(heading);
        for (const student of group.students) {
            const card = element('article', 'workload-student');
            card.append(element('h4', '', `${student.name} (${student.assignments.length})`));
            if (!student.assignments.length) card.append(element('p', 'workload-note', 'No projects assigned'));
            for (const assignment of student.assignments) {
                const project = state.board.projects.find(item => item.id === assignment.projectId);
                const item = element('div', 'workload-assignment');
                item.append(element('span', '', project.name));
                if (assignment.role) item.append(element('small', '', assignment.role));
                item.append(element('span', 'workload-note', `${weightOf(project.weight)} × ${weightOf(assignment.weight)} = ${weightOf(project.weight) * weightOf(assignment.weight)}`));
                card.append(item);
            }
            column.append(card);
        }
        $('workload').append(column);
    }
    $('workload').scrollLeft = scroll;
    updatePagination();
}
function renderRoster() {
    const scroll = $('roster').scrollTop;
    $('roster').replaceChildren();
    for (const student of visibleStudents()) {
        const row = element('div', 'student-row');
        row.dataset.studentId = student.id;
        const title = `${student.name} (${memberships(state.board, student.id).length})`;
        if (canEdit()) {
            row.append(handle('student', student.id, student.name));
            const select = button(title, `Select ${title}`, event => selectStudent(student.id, event), 'student-select');
            select.setAttribute('aria-pressed', String(state.selected.has(student.id)));
            row.append(select);
        } else row.append(element('span', 'student-readonly', title));
        $('roster').append(row);
    }
    if (!visibleStudents().length) $('roster').append(element('p', 'empty', 'No matching students.'));
    $('roster').scrollTop = scroll;
    $('student-total').textContent = `(${state.board.students.length})`;
    $('selection-tools').hidden = !canEdit();
    $('roster-hint').textContent = canEdit() ? 'Drag handles to assign. Drop a project member here to remove them. (N) = active project count.' : '(N) = active project count.';
    updateSelection();
}
function renderCatalog() {
    const projects = state.board.projects.filter(project => !project.active);
    $('catalog').replaceChildren();
    for (const project of projects) {
        const item = element('div', 'catalog-item');
        item.dataset.drop = 'catalog-project';
        item.dataset.projectId = project.id;
        if (canEdit()) {
            const controls = element('div', 'catalog-controls');
            controls.append(handle('project', project.id, project.name), button('Activate ↑', `Activate ${project.name}`, () => activate(project.id)));
            item.append(controls);
        }
        item.append(element('h3', '', project.name));
        $('catalog').append(item);
    }
    if (!projects.length) $('catalog').append(element('p', 'empty', 'All projects are active.'));
    $('catalog-total').textContent = `(${projects.length})`;
    $('new-project').hidden = !canEdit();
    if (!canEdit()) $('project-form').hidden = true;
    $('catalog-hint').textContent = canEdit() ? 'Drag projects into the board. Drop students on a project to activate and assign.' : 'Projects available to start.';
}
function render() {
    if (!state.board) return;
    renderProjects();
    renderWorkload();
    renderRoster();
    renderCatalog();
    updateView();
    updateStatus();
}
function updateView() {
    const projects = state.view === 'projects';
    $('project-view').setAttribute('aria-pressed', String(projects));
    $('workload-view').setAttribute('aria-pressed', String(!projects));
    $('fit-width').setAttribute('aria-pressed', String(state.fitWidth));
    $('public-view').hidden = !state.canEdit;
    $('public-view').setAttribute('aria-pressed', String(state.publicView));
    $('app').classList.toggle('read-only', !canEdit());
    $('app').classList.toggle('panes-collapsed', state.panesCollapsed);
    $('bottom-panes').hidden = state.panesCollapsed;
    $('toggle-panes').setAttribute('aria-expanded', String(!state.panesCollapsed));
    $('toggle-panes').textContent = `${state.panesCollapsed ? '▸' : '▾'} Students & available projects`;
    $('projects').hidden = !projects;
    $('workload').hidden = projects;
    $('workspace-title').textContent = projects ? 'Active projects' : 'Student workload';
    $('workspace-hint').textContent = projects ? canEdit() ? 'Drag names together to group · changes save automatically' : 'Project assignments update live' : 'Lightest → heaviest · project weight × student multiplier';
    updatePagination();
}
function updatePagination() {
    const pageCounts = {};
    for (const view of ['projects', 'workload']) {
        const grid = $(view);
        const cards = [...grid.children].filter(node => node.matches('.project-card, .workload-column'));
        pageCounts[view] = Math.max(1, Math.ceil(cards.length / state.pageSize));
        state.pages[view] = Math.min(state.pages[view], pageCounts[view] - 1);
        grid.classList.toggle('fit-width', state.fitWidth);
        grid.style.setProperty('--visible-columns', String(Math.min(state.pageSize, cards.length) || 1));
        cards.forEach((card, index) => { card.hidden = state.fitWidth && Math.floor(index / state.pageSize) !== state.pages[view]; });
    }
    $('page-tools').hidden = !state.fitWidth;
    $('page-size-label').textContent = state.view === 'projects' ? 'Projects per page' : 'Columns per page';
    $('page-status').textContent = `${state.pages[state.view] + 1} / ${pageCounts[state.view]}`;
    $('previous-page').disabled = state.pages[state.view] === 0;
    $('next-page').disabled = state.pages[state.view] >= pageCounts[state.view] - 1;
}

$('roster').addEventListener('pointerdown', event => {
    if (!canEdit() || event.button !== 0 || event.target.closest('.student-row') || event.pointerType === 'touch') return;
    const start = { x: event.clientX, y: event.clientY };
    const initial = event.ctrlKey || event.metaKey ? new Set(state.selected) : new Set();
    const rectangle = element('div', 'marquee');
    document.body.append(rectangle);
    $('roster').setPointerCapture(event.pointerId);
    const move = next => {
        const bounds = { left: Math.min(start.x, next.clientX), right: Math.max(start.x, next.clientX), top: Math.min(start.y, next.clientY), bottom: Math.max(start.y, next.clientY) };
        Object.assign(rectangle.style, { left: `${bounds.left}px`, top: `${bounds.top}px`, width: `${bounds.right - bounds.left}px`, height: `${bounds.bottom - bounds.top}px` });
        state.selected = new Set(initial);
        $('roster').querySelectorAll('.student-row').forEach(row => {
            const box = row.getBoundingClientRect();
            if (box.left <= bounds.right && box.right >= bounds.left && box.top <= bounds.bottom && box.bottom >= bounds.top) state.selected.add(row.dataset.studentId);
        });
        updateSelection();
    };
    const end = () => { rectangle.remove(); $('roster').removeEventListener('pointermove', move); $('roster').removeEventListener('pointerup', end); $('roster').removeEventListener('pointercancel', end); };
    $('roster').addEventListener('pointermove', move);
    $('roster').addEventListener('pointerup', end);
    $('roster').addEventListener('pointercancel', end);
});
$('project-view').addEventListener('click', () => { state.view = 'projects'; updateView(); });
$('workload-view').addEventListener('click', () => { state.view = 'workload'; if (state.board) renderWorkload(); updateView(); });
$('fit-width').addEventListener('click', () => { state.fitWidth = !state.fitWidth; updateView(); });
$('page-size').addEventListener('change', () => { state.pageSize = Number($('page-size').value); state.pages = { projects: 0, workload: 0 }; updatePagination(); });
$('previous-page').addEventListener('click', () => { state.pages[state.view] = Math.max(0, state.pages[state.view] - 1); updatePagination(); });
$('next-page').addEventListener('click', () => { state.pages[state.view]++; updatePagination(); });
$('toggle-panes').addEventListener('click', () => { state.panesCollapsed = !state.panesCollapsed; updateView(); });
$('public-view').addEventListener('click', () => {
    state.publicView = !state.publicView;
    clearDrag();
    state.selected.clear();
    state.queue?.save();
    render();
});
$('search').addEventListener('input', () => { if (state.board) renderRoster(); });
$('select-all').addEventListener('click', () => { state.selected = new Set(visibleStudents().map(student => student.id)); updateSelection(); });
$('clear-selection').addEventListener('click', () => { state.selected.clear(); updateSelection(); });
$('undo').addEventListener('click', () => {
    if (!canEdit() || !state.history.length) return;
    state.board = state.history.pop();
    state.queue.update(state.board);
    render();
    announce('Last change undone.');
});
$('retry').addEventListener('click', () => state.queue?.save({ retry: true }));
$('reload').addEventListener('click', () => load({ discard: true }));
$('new-project').addEventListener('click', () => { $('project-form').hidden = false; $('project-name').focus(); });
$('cancel-project').addEventListener('click', () => { $('project-form').hidden = true; $('project-form').reset(); });
$('project-form').addEventListener('submit', event => {
    event.preventDefault();
    const name = $('project-name').value.trim();
    if (!name || !canEdit()) return;
    mutate(board => { board.projects.push({ id: crypto.randomUUID(), name, active: false, status: '', deliveryDate: '', weight: 1 }); return board; }, 'Project added to Available projects.');
    $('project-form').reset();
    $('project-form').hidden = true;
});
function close() { if (window.parent !== window) window.parent.postMessage({ type: 'professorbenjamin:group-board-close' }, location.origin); }
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !state.dragging) close();
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); state.queue?.save({ retry: true }); }
});
window.addEventListener('beforeunload', event => {
    if (state.queue?.dirty) { event.preventDefault(); event.returnValue = ''; }
});
function editing() { return state.dragging || ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName); }
function refresh() { if (!state.queue?.dirty && !state.queue?.saving && !editing()) load({ quiet: true }); }
window.addEventListener('message', event => {
    if (event.source !== window.parent || event.origin !== location.origin) return;
    if (event.data?.type === 'professorbenjamin:theme') {
        const theme = event.data.theme;
        if (!theme) return;
        const root = document.documentElement;
        if (theme.background) root.style.setProperty('--bg', theme.background);
        if (theme.foreground) root.style.setProperty('--fg', theme.foreground);
        if (Array.isArray(theme.colors)) theme.colors.slice(0, 4).forEach((color, index) => { if (color) root.style.setProperty(`--color__0${index + 1}`, color); });
        const fonts = { terminal: "'Board Terminal', monospace", iosevka: "'Board Iosevka', monospace", garamond: "'Board Garamond', serif", sans: "'Board Sans', sans-serif" };
        root.style.setProperty('--font', fonts[theme.font] || fonts.terminal);
        root.style.fontSynthesis = theme.font === 'garamond' ? 'none' : '';
        root.style.setProperty('--heading-font-style', theme.font === 'garamond' ? 'italic' : 'normal');
    }
    if (event.data?.type === 'professorbenjamin:focus') refresh();
    if (event.data?.type === 'professorbenjamin:blur') state.queue?.save();
});
window.addEventListener('focus', refresh);
setInterval(() => { if (!document.hidden) refresh(); }, 8000);
load();

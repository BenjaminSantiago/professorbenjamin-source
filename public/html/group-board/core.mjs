export const clone = value => JSON.parse(JSON.stringify(value));
export const clampWeight = value => Math.max(0, Math.min(10, Math.round(Number(value) * 2) / 2));
export const weightOf = value => Number.isFinite(value) ? value : 1;

export function memberships(board, studentId) {
    const active = new Set(board.projects.filter(project => project.active).map(project => project.id));
    return board.assignments.filter(item => item.studentId === studentId && active.has(item.projectId));
}

function clearSingleMemberGroups(board) {
    const counts = new Map();
    for (const item of board.assignments) if (item.groupId) {
        const key = `${item.projectId}/${item.groupId}`;
        counts.set(key, (counts.get(key) || 0) + 1);
    }
    for (const item of board.assignments) if (item.groupId && counts.get(`${item.projectId}/${item.groupId}`) < 2) delete item.groupId;
    return board;
}

export function addStudents(board, studentIds, projectId, sourceProjectId = null) {
    const next = clone(board);
    const project = next.projects.find(item => item.id === projectId);
    if (!project) return next;
    project.active = true;
    const validIds = new Set(next.students.map(item => item.id));
    for (const studentId of new Set(studentIds)) {
        if (!validIds.has(studentId)) continue;
        const target = next.assignments.find(item => item.studentId === studentId && item.projectId === projectId);
        // A duplicate drop is a no-op: neither membership nor its role is lost.
        if (target) continue;
        const source = sourceProjectId && next.assignments.find(item => item.studentId === studentId && item.projectId === sourceProjectId);
        next.assignments.push({ studentId, projectId, role: source?.role || '', weight: weightOf(source?.weight) });
        if (source) next.assignments = next.assignments.filter(item => item !== source);
    }
    return clearSingleMemberGroups(next);
}

export function removeStudents(board, studentIds, projectId) {
    const ids = new Set(studentIds);
    return clearSingleMemberGroups({ ...clone(board), assignments: board.assignments.filter(item => !(ids.has(item.studentId) && item.projectId === projectId)).map(clone) });
}

export function groupStudents(board, studentIds, projectId, targetStudentId, sourceProjectId = null, newGroupId = crypto.randomUUID()) {
    const target = board.assignments.find(item => item.studentId === targetStudentId && item.projectId === projectId);
    if (!target) return clone(board);
    const next = addStudents(board, studentIds, projectId, sourceProjectId);
    const ids = new Set([...studentIds, targetStudentId]);
    const members = next.assignments.filter(item => item.projectId === projectId);
    const existingGroups = new Set(members.filter(item => ids.has(item.studentId) && item.groupId).map(item => item.groupId));
    const combined = members.filter(item => ids.has(item.studentId) || (item.groupId && existingGroups.has(item.groupId)));
    if (combined.length < 2) return next;
    const groupId = target.groupId || [...existingGroups][0] || newGroupId;
    for (const item of combined) item.groupId = groupId;
    return next;
}

export function ungroupStudents(board, projectId, groupId) {
    const next = clone(board);
    for (const item of next.assignments) if (item.projectId === projectId && item.groupId === groupId) delete item.groupId;
    return next;
}

export function deactivateProject(board, projectId) {
    const next = clone(board);
    const project = next.projects.find(item => item.id === projectId);
    if (project) project.active = false;
    next.assignments = next.assignments.filter(item => item.projectId !== projectId);
    return next;
}

export function reorderProject(board, projectId, beforeId = null) {
    const next = clone(board);
    const index = next.projects.findIndex(item => item.id === projectId);
    if (index < 0 || projectId === beforeId) return next;
    const [project] = next.projects.splice(index, 1);
    project.active = true;
    const target = beforeId ? next.projects.findIndex(item => item.id === beforeId) : -1;
    next.projects.splice(target < 0 ? next.projects.length : target, 0, project);
    return next;
}

export function workloadGroups(board) {
    const projects = new Map(board.projects.map(project => [project.id, project]));
    const groups = new Map();
    for (const student of board.students) {
        const assignments = memberships(board, student.id);
        const total = assignments.reduce((sum, item) => sum + weightOf(projects.get(item.projectId)?.weight) * weightOf(item.weight), 0);
        if (!groups.has(total)) groups.set(total, []);
        groups.get(total).push({ ...student, total, assignments });
    }
    return [...groups.entries()].sort(([a], [b]) => a - b).map(([total, students]) => ({ total, students }));
}

// Serial writes acknowledge only the snapshot sent, so typing during a request
// remains dirty and is saved against the newly acknowledged revision.
export class AutosaveQueue {
    constructor({ board, revision, request, onState = () => {}, onAcknowledged = () => {}, delay = 400 }) {
        this.board = clone(board);
        this.saved = JSON.stringify(board);
        this.revision = revision;
        this.request = request;
        this.onState = onState;
        this.onAcknowledged = onAcknowledged;
        this.delay = delay;
        this.version = 0;
        this.saving = false;
        this.error = null;
        this.conflict = false;
        this.timer = null;
    }
    get dirty() { return Boolean(this.error) || JSON.stringify(this.board) !== this.saved; }
    update(board) {
        this.board = clone(board);
        this.version++;
        clearTimeout(this.timer);
        if (!this.error && !this.saving && this.dirty) this.timer = setTimeout(() => this.save(), this.delay);
        this.onState();
    }
    baseline(board, revision) {
        clearTimeout(this.timer);
        this.board = clone(board);
        this.saved = JSON.stringify(board);
        this.revision = revision;
        this.version++;
        this.error = null;
        this.conflict = false;
        this.onState();
    }
    async save({ retry = false } = {}) {
        clearTimeout(this.timer);
        if (this.saving || this.conflict || (this.error && !retry) || !this.dirty) return;
        const sent = clone(this.board);
        const version = this.version;
        this.saving = true;
        this.error = null;
        this.onState();
        try {
            const result = await this.request(sent, this.revision);
            this.revision = result.revision;
            this.saved = JSON.stringify(result.board);
            const unchanged = version === this.version;
            if (unchanged) this.board = clone(result.board);
            this.onAcknowledged(result, unchanged);
        } catch (error) {
            this.error = error;
            this.conflict = error.status === 409;
        } finally {
            this.saving = false;
            if (!this.error && this.dirty) this.timer = setTimeout(() => this.save(), this.delay);
            this.onState();
        }
    }
}

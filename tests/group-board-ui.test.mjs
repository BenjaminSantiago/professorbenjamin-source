import test from 'node:test';
import assert from 'node:assert/strict';
import { clone, addStudents, removeStudents, groupStudents, ungroupStudents, deactivateProject, reorderProject, memberships, workloadGroups, AutosaveQueue } from '../public/html/group-board/core.mjs';

function board() {
    return {
        students: [{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Bea' }, { id: 'c', name: 'Cam' }],
        projects: [{ id: 'one', name: 'One', active: true, weight: 1, status: '', deliveryDate: '' }, { id: 'two', name: 'Two', active: false, weight: 2, status: '', deliveryDate: '' }, { id: 'three', name: 'Three', active: true, weight: .5, status: '', deliveryDate: '' }],
        assignments: [{ studentId: 'a', projectId: 'one', role: 'Typesetting', weight: 1.5 }],
    };
}
test('batch assignment activates catalog projects, keeps roster and prevents duplicates', () => {
    const original = board();
    const next = addStudents(original, ['a', 'b', 'b', 'invalid'], 'two');
    assert.equal(next.projects.find(item => item.id === 'two').active, true);
    assert.equal(next.students.length, 3);
    assert.equal(next.assignments.length, 3);
    assert.equal(memberships(next, 'a').length, 2);
    assert.equal(memberships(next, 'b').length, 1);
    assert.equal(original.assignments.length, 1);
});
test('moving members preserves roles and multipliers; duplicate drops preserve both memberships', () => {
    const moved = addStudents(board(), ['a'], 'two', 'one');
    assert.deepEqual(moved.assignments, [{ studentId: 'a', projectId: 'two', role: 'Typesetting', weight: 1.5 }]);
    const multiple = addStudents(board(), ['a'], 'two');
    multiple.assignments[1].role = 'Design';
    const duplicate = addStudents(multiple, ['a'], 'two', 'one');
    assert.deepEqual(duplicate, multiple);
});
test('removing a membership and putting away a project preserve all other work', () => {
    const multiple = addStudents(board(), ['a', 'b'], 'two');
    const removed = removeStudents(multiple, ['a'], 'two');
    assert.equal(memberships(removed, 'a').length, 1);
    assert.equal(memberships(removed, 'b').length, 1);
    const inactive = deactivateProject(multiple, 'two');
    assert.equal(inactive.projects.find(item => item.id === 'two').active, false);
    assert.equal(inactive.assignments.length, 1);
    assert.deepEqual(inactive.students, multiple.students);
});
test('project reordering changes active card order and activates catalog projects', () => {
    const next = reorderProject(board(), 'two', 'one');
    assert.deepEqual(next.projects.filter(item => item.active).map(item => item.id), ['two', 'one', 'three']);
    assert.deepEqual(reorderProject(next, 'two').projects.map(item => item.id), ['one', 'three', 'two']);
});
test('workload groups use exact weighted totals and preserve actual assignment count', () => {
    const next = addStudents(board(), ['a', 'b'], 'three');
    next.assignments.find(item => item.studentId === 'b').weight = .5;
    const groups = workloadGroups(next);
    assert.deepEqual(groups.map(group => group.total), [0, .25, 2]);
    assert.equal(groups.at(-1).students[0].assignments.length, 2);
    assert.equal(groups[0].students[0].name, 'Cam');
    next.projects.find(item => item.id === 'three').weight = 0;
    assert.deepEqual(workloadGroups(next).map(group => group.total), [0, 1.5]);
});

test('grouping within a project preserves individual roles, weights, memberships and workload', () => {
    const original = addStudents(board(), ['b', 'c'], 'one');
    const grouped = groupStudents(original, ['b'], 'one', 'a', 'one', 'group-1');
    assert.deepEqual(grouped.assignments.map(item => item.groupId), ['group-1', 'group-1', undefined]);
    assert.equal(grouped.assignments[0].role, 'Typesetting');
    assert.equal(grouped.assignments[0].weight, 1.5);
    assert.equal(grouped.assignments.length, original.assignments.length);
    assert.deepEqual(workloadGroups(grouped).map(group => group.total), workloadGroups(original).map(group => group.total));
    assert.ok(original.assignments.every(item => !item.groupId));
});

test('dropping roster students onto a member adds them and extends that member’s group', () => {
    const pair = groupStudents(board(), ['b'], 'one', 'a', null, 'group-1');
    const all = groupStudents(pair, ['c', 'b', 'c', 'invalid'], 'one', 'a', null, 'unused');
    assert.equal(all.assignments.length, 3);
    assert.ok(all.assignments.every(item => item.groupId === 'group-1'));
    assert.deepEqual(groupStudents(board(), ['a'], 'one', 'a', 'one', 'unused'), board());
    assert.deepEqual(groupStudents(board(), ['b'], 'one', 'invalid', null, 'unused'), board());
});

test('dragging between existing groups merges both groups without duplicating students', () => {
    const original = board();
    original.students.push({ id: 'd', name: 'Dev' });
    const first = groupStudents(original, ['b'], 'one', 'a', null, 'group-1');
    const assigned = addStudents(first, ['c', 'd'], 'one');
    const second = groupStudents(assigned, ['d'], 'one', 'c', 'one', 'group-2');
    const merged = groupStudents(second, ['b'], 'one', 'c', 'one', 'unused');
    assert.equal(merged.assignments.length, 4);
    assert.ok(merged.assignments.every(item => item.groupId === 'group-2'));
});

test('moving or removing grouped students clears single-member groups and keeps other assignments', () => {
    const pair = groupStudents(board(), ['b'], 'one', 'a', null, 'group-1');
    const moved = addStudents(pair, ['a'], 'three', 'one');
    assert.ok(moved.assignments.every(item => !item.groupId));
    assert.deepEqual(moved.assignments.find(item => item.studentId === 'a'), { studentId: 'a', projectId: 'three', role: 'Typesetting', weight: 1.5 });
    assert.deepEqual(removeStudents(pair, ['b'], 'one'), board());
    const three = groupStudents(pair, ['c'], 'one', 'a', null, 'unused');
    const two = removeStudents(three, ['c'], 'one');
    assert.ok(two.assignments.every(item => item.groupId === 'group-1'));
    const destination = addStudents(pair, ['c'], 'three');
    const regrouped = groupStudents(destination, ['a'], 'three', 'c', 'one', 'group-2');
    assert.equal(regrouped.assignments.find(item => item.studentId === 'b').groupId, undefined);
    assert.ok(regrouped.assignments.filter(item => item.projectId === 'three').every(item => item.groupId === 'group-2'));
});

test('ungrouping keeps assignments and only affects the chosen project', () => {
    const pair = groupStudents(board(), ['b'], 'one', 'a', null, 'group-1');
    const both = addStudents(pair, ['a', 'b'], 'three');
    const twoGroups = groupStudents(both, ['b'], 'three', 'a', 'three', 'group-1');
    const ungrouped = ungroupStudents(twoGroups, 'one', 'group-1');
    assert.equal(ungrouped.assignments.length, twoGroups.assignments.length);
    assert.ok(ungrouped.assignments.filter(item => item.projectId === 'one').every(item => !item.groupId));
    assert.ok(ungrouped.assignments.filter(item => item.projectId === 'three').every(item => item.groupId === 'group-1'));
    assert.equal(ungrouped.assignments[0].role, 'Typesetting');
    assert.equal(ungrouped.assignments[0].weight, 1.5);
});

function createQueue(t, request) {
    const queue = new AutosaveQueue({ board: board(), revision: 4, request, delay: 60000 });
    t.after(() => clearTimeout(queue.timer));
    return queue;
}
test('autosave sends no initial write and serializes new edits made during an in-flight save', async t => {
    const calls = [];
    const queue = createQueue(t, (snapshot, revision) => new Promise(resolve => calls.push({ snapshot, revision, resolve })));
    assert.equal(queue.dirty, false);
    await queue.save();
    assert.equal(calls.length, 0);
    const first = addStudents(board(), ['b'], 'one');
    queue.update(first);
    const firstSave = queue.save();
    assert.equal(calls[0].revision, 4);
    const second = addStudents(first, ['c'], 'three');
    queue.update(second);
    await queue.save();
    assert.equal(calls.length, 1, 'parallel PUT requests are prohibited');
    calls[0].resolve({ board: first, revision: 5 });
    await firstSave;
    assert.deepEqual(queue.board, second, 'acknowledgement cannot clobber newer edits');
    assert.equal(queue.dirty, true);
    const secondSave = queue.save();
    assert.equal(calls[1].revision, 5);
    assert.deepEqual(calls[1].snapshot, second);
    calls[1].resolve({ board: second, revision: 6 });
    await secondSave;
    assert.equal(queue.dirty, false);
    assert.equal(queue.revision, 6);
});
test('undo during an in-flight save queues the restored board after acknowledgement', async t => {
    let resolve;
    const queue = createQueue(t, () => new Promise(done => { resolve = done; }));
    const original = board();
    const changed = addStudents(original, ['b'], 'one');
    queue.update(changed);
    const saving = queue.save();
    queue.update(original);
    resolve({ board: changed, revision: 5 });
    await saving;
    assert.deepEqual(queue.board, original);
    assert.equal(queue.dirty, true);
});
test('409 retains local edits and cannot be retried into an overwrite', async t => {
    let requests = 0;
    const queue = createQueue(t, async () => { requests++; throw Object.assign(new Error('Conflict'), { status: 409 }); });
    const changed = addStudents(board(), ['b'], 'one');
    queue.update(changed);
    await queue.save();
    assert.equal(queue.conflict, true);
    assert.deepEqual(queue.board, changed);
    assert.equal(queue.dirty, true);
    queue.update(addStudents(changed, ['c'], 'three'));
    await queue.save({ retry: true });
    assert.equal(requests, 1);
    queue.baseline(board(), 8);
    assert.equal(queue.conflict, false);
    assert.equal(queue.dirty, false);
    assert.equal(queue.revision, 8);
});
test('network failure retains drafts and revision until explicit retry succeeds', async t => {
    let requests = 0;
    const queue = createQueue(t, async (snapshot, revision) => {
        requests++;
        if (requests === 1) throw new Error('Offline');
        assert.equal(revision, 4);
        return { board: clone(snapshot), revision: 5 };
    });
    const changed = addStudents(board(), ['b'], 'one');
    queue.update(changed);
    await queue.save();
    assert.equal(queue.dirty, true);
    assert.equal(queue.error.message, 'Offline');
    assert.equal(queue.timer?._destroyed, true);
    await queue.save();
    assert.equal(requests, 1);
    await queue.save({ retry: true });
    assert.equal(queue.dirty, false);
    assert.equal(queue.error, null);
    assert.equal(queue.revision, 5);
});
test('a failed request after undo remains retryable even when local data matches the old baseline', async t => {
    let reject;
    const queue = createQueue(t, () => new Promise((resolve, fail) => { reject = fail; }));
    queue.update(addStudents(board(), ['b'], 'one'));
    const saving = queue.save();
    queue.update(board());
    reject(new Error('Connection lost before acknowledgement'));
    await saving;
    assert.equal(queue.dirty, true, 'a failed write leaves the remote outcome uncertain');
    let retrySnapshot;
    queue.request = async snapshot => { retrySnapshot = snapshot; return { board: snapshot, revision: 5 }; };
    await queue.save({ retry: true });
    assert.deepEqual(retrySnapshot, board());
    assert.equal(queue.dirty, false);
});

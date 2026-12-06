(() => {
    const board = document.querySelector('#resonance-board');
    const status = document.querySelector('#resonance-status');
    const url = '/api/shining-memories/resonance';
    const groups = [...board.querySelectorAll('[data-group]')];
    let current;
    let pending = false;

    function button(label, action, name, extraClass = '') {
        const element = document.createElement('button');
        element.type = 'button';
        element.className = 'resonance-action ' + extraClass;
        element.textContent = label;
        element.setAttribute('aria-label', label + ' ' + name);
        element.addEventListener('click', action);
        return element;
    }

    function render() {
        for (const group of groups) {
            const key = group.dataset.group;
            const rows = current.sections[key];
            const body = group.querySelector('tbody');
            group.querySelector('form').hidden = true;
            body.replaceChildren();
            rows.forEach((row, index) => {
                const tr = body.insertRow();
                row.forEach(value => { tr.insertCell().textContent = value; });
                const sources = current.evidence?.[key]?.[index];
                if (sources?.length) {
                    const detail = document.createElement('details');
                    detail.className = 'resonance-evidence';
                    const caption = document.createElement('summary');
                    caption.textContent = '交往依据（' + sources.length + '）';
                    detail.append(caption);
                    for (const entry of sources) {
                        const quote = document.createElement('blockquote');
                        quote.textContent = entry.label + ' · ' + entry.quote;
                        detail.append(quote);
                    }
                    tr.cells[row.length - 1].append(detail);
                }
                tr.insertCell().append(
                    button('编辑', () => edit(group, row, index), row[0]),
                    button('删除', () => {
                        if (confirm('删除条目「' + row[0] + '」？')) {
                            change(key, next => next.splice(index, 1), () => group.querySelector('[data-add]').focus());
                        }
                    }, row[0], 'resonance-delete')
                );
            });
            group.querySelector('[data-empty]').hidden = rows.length > 0;
            group.querySelector('[data-add]').disabled = rows.length >= 30;
        }
        board.querySelectorAll('[data-diagram]').forEach(label => {
            const [key, index] = label.dataset.diagram.split(':');
            label.textContent = current.sections[key][index]?.[0] || '';
            label.title = current.sections[key][index]?.join('：') || '';
        });
    }

    async function request(method, data, path = "") {
        const response = await fetch(url + path, {
            method, credentials: 'same-origin', cache: 'no-store',
            headers: data ? {'Content-Type': 'application/json'} : undefined,
            body: data ? JSON.stringify(data) : undefined
        });
        if (!response.ok) {
            const details = await response.json();
            throw new Error(details.error || '图谱暂时无法读取或保存。');
        }
        return response.json();
    }

    async function change(key, mutate, success) {
        if (pending) return;
        pending = true;
        const next = structuredClone(current);
        mutate(next.sections[key]);
        status.textContent = '正在保存…';
        try {
            updateState(await request('PUT', {revision: next.revision, sections: next.sections}));
            success();
            status.textContent = '已保存';
        } catch (error) {
            status.textContent = error.message;
        } finally {
            pending = false;
        }
    }

    function edit(group, row, index) {
        if (pending) return;
        groups.forEach(panel => { panel.querySelector('form').hidden = true; });
        const form = group.querySelector('form');
        const inputs = [...form.querySelectorAll('textarea')];
        inputs.forEach((input, column) => { input.value = row?.[column] || ''; });
        form.hidden = false;
        form.onsubmit = event => {
            event.preventDefault();
            const values = inputs.map(input => input.value.trim());
            if (values.some(value => !value)) {
                status.textContent = '请填写每个字段。';
                return;
            }
            change(group.dataset.group, rows => {
                if (index === undefined) rows.push(values);
                else rows[index] = values;
            }, () => {
                form.hidden = true;
                group.querySelector('[data-add]').focus();
            });
        };
        inputs[0].focus();
    }

    for (const group of groups) {
        group.querySelector('[data-add]').onclick = () => edit(group);
        group.querySelector('[data-cancel]').onclick = () => {
            if (!pending) {
                group.querySelector('form').hidden = true;
                group.querySelector('[data-add]').focus();
            }
        };
    }
    const importForm = board.querySelector('#resonance-import');
    const source = importForm.querySelector('textarea');
    const importButton = board.querySelector('#resonance-open-import');
    const analyze = board.querySelector('#resonance-analyze');
    const versionsButton = board.querySelector('#resonance-open-versions');
    const versions = board.querySelector('#resonance-versions');
    const versionsStatus = board.querySelector('#resonance-versions-status');
    const versionList = board.querySelector('#resonance-version-list');

    function toggle(panel, control, open) {
        panel.hidden = !open;
        control.setAttribute('aria-expanded', String(open));
    }

    function updateState(data) {
        current = {revision: data.revision, sections: data.sections, evidence: data.evidence || {}};
        render();
    }

    async function runOperation(path, payload, progress, done) {
        if (pending) return;
        pending = true;
        status.textContent = progress;
        importForm.querySelector('button[type=submit]').disabled = true;
        try {
            done(await request('POST', payload, path));
        } catch (error) {
            status.textContent = error.message;
        } finally {
            importForm.querySelector('button[type=submit]').disabled = false;
            pending = false;
        }
    }

    importButton.onclick = () => {
        toggle(importForm, importButton, importForm.hidden);
        if (!importForm.hidden) source.focus();
    };
    importForm.onsubmit = event => {
        event.preventDefault();
        if (!source.value.trim()) {
            source.focus();
            status.textContent = '请粘贴要导入的新思考。';
            return;
        }
        runOperation('/import', {
            revision: current.revision, request_id: crypto.randomUUID(),
            content: source.value.trim(),
        }, '正在分析新思考…', data => {
            if (!data.changed) {
                status.textContent = '分析完成，没有需要新增或更新的条目。';
                return;
            }
            updateState(data);
            importForm.reset();
            toggle(importForm, importButton, false);
            importButton.focus();
            status.textContent = '导入完成，已保存一个版本。';
            if (!versions.hidden) loadVersions();
        });
    };

    analyze.onclick = () => {
        if (pending || !confirm('将近期的精神导师、朋友搭子资料、交往记录片段和现有图谱条目发给灵石区模型分析？')) return;
        runOperation('/analyze', {revision: current.revision, request_id: crypto.randomUUID()},
            '正在分析交往记录…', data => {
                updateState(data);
                status.textContent = data.changed
                    ? '分析完成，图谱已更新。使用 ' + data.source_count + ' 段记录。'
                    : '分析完成，现有记录暂不足以补充图谱。已检查 ' + data.source_count + ' 段记录。';
            });
    };

    async function loadVersions() {
        versionsStatus.textContent = '正在读取版本…';
        versionList.replaceChildren();
        try {
            const data = await request('GET', undefined, '/versions');
            for (const version of data.items) {
                const item = document.createElement('li');
                const time = document.createElement('time');
                time.dateTime = version.time;
                time.textContent = new Date(version.time).toLocaleString('zh-CN');
                const summary = document.createElement('span');
                summary.textContent = version.summary;
                item.append(time, summary, button('回退到该版本', () => {
                    if (!pending && confirm('以这个版本的内容替换当前图谱？')) {
                        runOperation('/versions/' + version.id + '/restore',
                            {revision: current.revision}, '正在回退版本…', restored => {
                                updateState(restored);
                                status.textContent = '已回退到 ' + time.textContent + ' 的版本。';
                            });
                    }
                }, time.textContent));
                versionList.append(item);
            }
            versionsStatus.textContent = data.items.length ? '' : '还没有已保存的导入版本。';
        } catch (error) {
            versionsStatus.textContent = error.message;
        }
    }

    versionsButton.onclick = () => {
        toggle(versions, versionsButton, versions.hidden);
        if (!versions.hidden) loadVersions();
    };

    request('GET').then(data => {
        current = data;
        render();
        board.querySelector('#resonance-panels').hidden = false;
        versionsButton.disabled = false;
        status.textContent = '';
    }).catch(error => { status.textContent = error.message; });
})();

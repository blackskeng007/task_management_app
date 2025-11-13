 
 
 let tasks = JSON.parse(localStorage.getItem('tasks')) || [];
        let filter = 'all';
        let searchQuery = '';
        let taskId = tasks.length > 0 ? Math.max(...tasks.map(t => t.id)) + 1 : 0;
        let currentPriority = null;
        let editingTaskId = null;

        const taskInput = document.getElementById('taskInput');
        const addBtn = document.getElementById('addBtn');
        const tasksList = document.getElementById('tasksList');
        const filterBtns = document.querySelectorAll('.filter-btn');
        const priorityBtns = document.querySelectorAll('.priority-btn');
        const searchBox = document.getElementById('searchBox');
        const totalTasksEl = document.getElementById('totalTasks');
        const completedTasksEl = document.getElementById('completedTasks');
        const editModal = document.getElementById('editModal');
        const editInput = document.getElementById('editInput');
        const themeToggle = document.querySelector('.theme-toggle');

        // Load theme
        if (localStorage.getItem('darkMode') === 'true') {
            document.body.classList.add('dark-mode');
            themeToggle.textContent = '☀️';
        }

        function saveTasks() {
            localStorage.setItem('tasks', JSON.stringify(tasks));
        }

        function addTask() {
            const text = taskInput.value.trim();
            if (!text) return;

            tasks.push({
                id: taskId++,
                text: text,
                completed: false,
                priority: currentPriority,
                createdAt: new Date().toLocaleString()
            });

            taskInput.value = '';
            currentPriority = null;
            priorityBtns.forEach(btn => btn.classList.remove('active'));
            saveTasks();
            render();
        }

        function toggleTask(id) {
            const task = tasks.find(t => t.id === id);
            if (task) {
                task.completed = !task.completed;
                saveTasks();
                render();
            }
        }

        function deleteTask(id) {
            tasks = tasks.filter(t => t.id !== id);
            saveTasks();
            render();
        }

        function editTask(id) {
            const task = tasks.find(t => t.id === id);
            if (task) {
                editingTaskId = id;
                editInput.value = task.text;
                editModal.classList.add('show');
                editInput.focus();
            }
        }

        function saveEdit() {
            const task = tasks.find(t => t.id === editingTaskId);
            if (task && editInput.value.trim()) {
                task.text = editInput.value.trim();
                saveTasks();
                closeEditModal();
                render();
            }
        }

        function closeEditModal() {
            editModal.classList.remove('show');
            editingTaskId = null;
            editInput.value = '';
        }

        function setFilter(newFilter) {
            filter = newFilter;
            filterBtns.forEach(btn => {
                btn.classList.toggle('active', btn.dataset.filter === filter);
            });
            render();
        }

        function setPriority(priority) {
            currentPriority = currentPriority === priority ? null : priority;
            priorityBtns.forEach(btn => {
                btn.classList.toggle('active', btn.dataset.priority === currentPriority);
            });
        }

        function clearCompleted() {
            tasks = tasks.filter(t => !t.completed);
            saveTasks();
            render();
        }

        function toggleTheme() {
            document.body.classList.toggle('dark-mode');
            const isDark = document.body.classList.contains('dark-mode');
            themeToggle.textContent = isDark ? '☀️' : '🌙';
            localStorage.setItem('darkMode', isDark);
        }

        function getFilteredTasks() {
            let filtered = tasks;
            
            if (filter === 'active') filtered = filtered.filter(t => !t.completed);
            if (filter === 'completed') filtered = filtered.filter(t => t.completed);
            
            if (searchQuery) {
                filtered = filtered.filter(t => 
                    t.text.toLowerCase().includes(searchQuery.toLowerCase())
                );
            }

            return filtered.sort((a, b) => {
                const priorityOrder = { high: 0, medium: 1, low: 2, null: 3 };
                return priorityOrder[a.priority] - priorityOrder[b.priority];
            });
        }

        function render() {
            const filteredTasks = getFilteredTasks();
            
            if (filteredTasks.length === 0) {
                tasksList.innerHTML = `
                    <div class="empty-state">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M9 11l3 3L22 4"></path>
                            <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"></path>
                        </svg>
                        <p>${searchQuery ? 'No tasks found' :
                             filter === 'completed' ? 'No completed tasks yet' : 
                             filter === 'active' ? 'No active tasks' : 
                             'No tasks yet. Add one above!'}</p>
                    </div>
                `;
            } else {
                tasksList.innerHTML = filteredTasks.map(task => `
                    <div class="task-item ${task.completed ? 'completed' : ''} ${task.priority ? 'priority-' + task.priority : ''}">
                        <input type="checkbox" class="checkbox" 
                               ${task.completed ? 'checked' : ''} 
                               onchange="toggleTask(${task.id})">
                        <div class="task-content">
                            <div class="task-text">${task.text}</div>
                            <div class="task-meta">
                                ${task.priority ? `<span>Priority: ${task.priority}</span>` : ''}
                                <span>Added: ${task.createdAt}</span>
                            </div>
                        </div>
                        <div class="task-actions">
                            <button class="action-btn edit-btn" onclick="editTask(${task.id})">Edit</button>
                            <button class="action-btn delete-btn" onclick="deleteTask(${task.id})">Delete</button>
                        </div>
                    </div>
                `).join('');
            }

            const completed = tasks.filter(t => t.completed).length;
            totalTasksEl.textContent = `${tasks.length} task${tasks.length !== 1 ? 's' : ''}`;
            completedTasksEl.textContent = `${completed} completed`;
        }

        addBtn.addEventListener('click', addTask);
        taskInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') addTask();
        });

        filterBtns.forEach(btn => {
            btn.addEventListener('click', () => setFilter(btn.dataset.filter));
        });

        priorityBtns.forEach(btn => {
            btn.addEventListener('click', () => setPriority(btn.dataset.priority));
        });

        searchBox.addEventListener('input', (e) => {
            searchQuery = e.target.value;
            render();
        });

        editInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') saveEdit();
        });

        editModal.addEventListener('click', (e) => {
            if (e.target === editModal) closeEditModal();
        });

        render();
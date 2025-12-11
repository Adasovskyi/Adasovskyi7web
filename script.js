document.addEventListener('DOMContentLoaded', () => {
    const LS_KEY = 'lab7_logs';
    const SPEED = 4; 
    const BALL_RADIUS = 10; 

    let animId;
    let eventCounter = 0;
    let isRunning = false;
    let btnState = 'start'; 
    
    let stepFrameCounter = 0;

    let x = 1;
    let y = 1;
    let dx = 0; 
    let dy = 0;

    const workLayer = document.createElement('div');
    workLayer.id = 'work-layer';
    workLayer.innerHTML = `
        <div id="controls-area">
            <div id="msg-log">Ready...</div>
            <div id="btn-container">
                <button id="ctrl-btn">Start</button>
            </div>
            <button id="close-btn">Close</button>
        </div>
        <div id="anim-area">
            <div id="ball" style="display:none;"></div>
        </div>
    `;
    document.body.appendChild(workLayer);

    const playBtn = document.getElementById('play-btn'); 
    const closeBtn = document.getElementById('close-btn');
    const ctrlBtn = document.getElementById('ctrl-btn');
    const msgLog = document.getElementById('msg-log');
    const ball = document.getElementById('ball');
    const animArea = document.getElementById('anim-area');
    const tableContainer = document.getElementById('logs-table-container');

    function handleMainButtonClick() {
        if (btnState === 'start') {
            startAction();
        } else if (btnState === 'stop') {
            stopAction();
        } else if (btnState === 'reload') {
            reloadAction();
        }
    }

    if (ctrlBtn) ctrlBtn.addEventListener('click', handleMainButtonClick);

    function updateButtonUI(state) {
        btnState = state;
        ctrlBtn.textContent = state.charAt(0).toUpperCase() + state.slice(1);
    }

    function startAction() {
        if (isRunning) return;

        if (dx === 0 && dy === 0) {
            const angle = (Math.random() * 70 + 10) * (Math.PI / 180); 
            dx = SPEED * Math.cos(angle);
            dy = SPEED * Math.sin(angle);
            logImmediate("Start pressed. Ball started.", true); 
        } else {
            logImmediate("Start pressed. Resumed.", true);
        }

        ball.style.display = 'block';
        ball.style.left = x + 'px';
        ball.style.top = y + 'px';
        
        isRunning = true;
        animate();
        updateButtonUI('stop');
    }

    function stopAction() {
        isRunning = false;
        cancelAnimationFrame(animId);
        logImmediate("Stop pressed. Paused.", true);
        updateButtonUI('start');
    }

    function reloadAction() {
        x = 1; y = 1; dx = 0; dy = 0;
        stepFrameCounter = 0;
        ball.style.display = 'none';
        
        logImmediate("Reload pressed. Reset.", true);
        updateButtonUI('start');
    }

    function handleExit() {
        isRunning = false;
        cancelAnimationFrame(animId);
        logImmediate("Ball exited Anim area", true);
        updateButtonUI('reload');
    }

    function animate() {
        if (!isRunning) return;

        const containerW = animArea.clientWidth;
        const containerH = animArea.clientHeight;

        if (containerW === 0 || containerH === 0) {
            animId = requestAnimationFrame(animate);
            return;
        }

        x += dx;
        y += dy;

        let bounced = false;

        if (x <= 0) { 
            x = 0; dx = -dx; 
            logImmediate("Hit Left Wall", true); 
            bounced = true; 
        }
        if (y <= 0) { 
            y = 0; dy = -dy; 
            logImmediate("Hit Top Wall", true); 
            bounced = true; 
        }
        if (y >= containerH - BALL_RADIUS * 2) { 
            y = containerH - BALL_RADIUS * 2; 
            dy = -dy; 
            logImmediate("Hit Bottom Wall", true); 
            bounced = true; 
        }

        if (x > containerW) {
            handleExit();
            return;
        }

        ball.style.left = x + 'px';
        ball.style.top = y + 'px';

        if (!bounced) {
             stepFrameCounter++;
             
             const shouldSendToServer = (stepFrameCounter % 5 === 0);
             
             logImmediate("Step", shouldSendToServer); 
        }

        animId = requestAnimationFrame(animate);
    }

    function logImmediate(message, sendToServer = false) {
        eventCounter++;
        const data = {
            event_id: eventCounter,
            message: message,
            client_time: new Date().toISOString(),
            method: 'immediate'
        };
        
        if(msgLog) msgLog.textContent = `${eventCounter}. ${message}`;

        saveToLocalStorage(data);

        if (sendToServer) {
            fetch('server.php', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify(data)
            }).catch(err => console.error("Server error:", err));
        }
    }

    function saveToLocalStorage(data) {
        let storage = JSON.parse(localStorage.getItem(LS_KEY) || "[]");
        let lsData = {...data};
        lsData.ls_save_time = new Date().toISOString(); 
        lsData.method = 'local_storage'; 
        storage.push(lsData);
        localStorage.setItem(LS_KEY, JSON.stringify(storage));
    }

    function sendBatchToServer() {
        let storage = JSON.parse(localStorage.getItem(LS_KEY) || "[]");
        if(storage.length > 0) {
            fetch('server.php', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({ batch_data: storage })
            }).then(() => console.log("Batch sent"));
        }
    }

    if(playBtn) {
        playBtn.addEventListener('click', () => {
            workLayer.style.display = 'block';
            
            localStorage.removeItem(LS_KEY);
            eventCounter = 0;
            reloadAction(); 

            fetch('server.php', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({ action: 'clear' })
            }).catch(err => console.error(err));
        });
    }

    if(closeBtn) {
        closeBtn.addEventListener('click', () => {
            workLayer.style.display = 'none';
            isRunning = false;
            cancelAnimationFrame(animId);
            
            sendBatchToServer();
            setTimeout(fetchAndDisplayLogs, 500); 
        });
    }

    function fetchAndDisplayLogs() {
        const localData = JSON.parse(localStorage.getItem(LS_KEY) || "[]");
        fetch('server.php?t=' + Date.now())
            .then(res => res.json())
            .then(serverData => renderTable(localData, serverData))
            .catch(err => console.error("Fetch logs error:", err));
    }

    function renderTable(localData, serverData) {
        let immediateLogs = serverData.filter(d => d.method === 'immediate');
        immediateLogs.sort((a, b) => Number(a.event_id) - Number(b.event_id));

        let html = `<h3>Logs Comparison (Every 5th Step Saved to Server)</h3>
        <table class="log-table">
            <thead>
                <tr><th>ID</th><th>Message</th><th>Client Time</th><th>Server Time</th><th>Diff (ms)</th></tr>
            </thead><tbody>`;

        immediateLogs.forEach(sItem => {
            const lItem = localData.find(l => l.event_id == sItem.event_id);
            let displayLTime = '-', displaySTime = '-', diffDisplay = '-';

            if (lItem && sItem.server_time) {
                displayLTime = lItem.client_time.split('T')[1].replace('Z', '');
                displaySTime = sItem.server_time.split(' ')[1] || sItem.server_time;
                
                let serverTimeFixed = sItem.server_time.replace(' ', 'T');
                if (!serverTimeFixed.endsWith('Z')) serverTimeFixed += 'Z';
                
                const t1 = new Date(lItem.client_time).getTime();
                const t2 = new Date(serverTimeFixed).getTime();
                if (!isNaN(t1) && !isNaN(t2)) diffDisplay = t2 - t1;
            }

            html += `<tr>
                <td>${sItem.event_id}</td><td>${sItem.message}</td>
                <td>${displayLTime}</td><td>${displaySTime}</td>
                <td style="text-align: right;">${diffDisplay}</td> 
            </tr>`;
        });
        html += `</tbody></table>`;
        tableContainer.innerHTML = html;
    }
});
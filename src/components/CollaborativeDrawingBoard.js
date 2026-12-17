import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Pencil, Eraser, Type, Trash2, Download, Maximize2, Minimize2, GraduationCap, User, Lightbulb, Check, X, Undo2 } from 'lucide-react';
import './CollaborativeDrawingBoard.css';

/** Pen colours — tools, so they keep their colours — with names to read out. */
const COLOURS = [
  { value: '#1f2937', en: 'Black', ar: 'أسود' },
  { value: '#e53935', en: 'Red', ar: 'أحمر' },
  { value: '#f57c00', en: 'Orange', ar: 'برتقالي' },
  { value: '#fbd000', en: 'Yellow', ar: 'أصفر' },
  { value: '#2e9e44', en: 'Green', ar: 'أخضر' },
  { value: '#00a3b4', en: 'Turquoise', ar: 'فيروزي' },
  { value: '#1e63d6', en: 'Blue', ar: 'أزرق' },
  { value: '#7b2fa8', en: 'Purple', ar: 'بنفسجي' },
  { value: '#e0569b', en: 'Pink', ar: 'وردي' },
  { value: '#7b4a26', en: 'Brown', ar: 'بني' },
  { value: '#ffffff', en: 'White', ar: 'أبيض' }
];

const MAX_UNDO = 25;

/** The signed-in learner's name and role, so nobody has to type them. */
const getAccount = () => {
  try {
    const session = JSON.parse(localStorage.getItem('stellar_session') || '{}');
    const email = (session.email || '').toLowerCase();
    const users = JSON.parse(localStorage.getItem('stellar_users') || '{}');
    const user = users[email] || {};
    const role = user.role || localStorage.getItem('stellar_role') || 'student';
    return { name: (user.name || '').trim(), role: role === 'teacher' ? 'teacher' : 'student' };
  } catch (error) {
    return { name: '', role: 'student' };
  }
};

const CollaborativeDrawingBoard = ({ language, fontSize, highContrast }) => {
  const ar = language === 'ar';
  const account = useRef(getAccount());
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const wsRef = useRef(null);
  const drawingRef = useRef(false);
  const lastDrawPoint = useRef(null);
  const historyRef = useRef([]);
  const [canUndo, setCanUndo] = useState(false);
  const [currentTool, setCurrentTool] = useState('pen');
  const [currentColor, setCurrentColor] = useState(COLOURS[0].value);
  const [lineWidth, setLineWidth] = useState(4);
  const [currentText, setCurrentText] = useState('');
  const [textPosition, setTextPosition] = useState({ x: 0, y: 0 });
  const [showTextInput, setShowTextInput] = useState(false);

  // The board opens straight away with the learner's own name; the name
  // screen is only a fallback for an account without one.
  const [isConnected, setIsConnected] = useState(false);
  const [username, setUsername] = useState(account.current.name);
  const [hasJoined, setHasJoined] = useState(!!account.current.name);
  const [users, setUsers] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [remoteCursors, setRemoteCursors] = useState({});
  const [isFullscreen, setIsFullscreen] = useState(false);
  const boardRef = useRef(null);
  const selectedRole = account.current.role;

  // ---------------------------------------------------------------------------
  // Drawing primitives (all in CSS pixels; the context is scaled once per resize)
  // ---------------------------------------------------------------------------
  const appFont = () => {
    try {
      return getComputedStyle(document.body).fontFamily || 'sans-serif';
    } catch (error) {
      return 'sans-serif';
    }
  };

  const drawSegment = (ctx, from, to, { color, width, tool }) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = width * 3;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
    }
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x === from.x && to.y === from.y ? to.x + 0.01 : to.x, to.y);
    ctx.stroke();
    ctx.restore();
  };

  const drawText = (textObj) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.font = `${textObj.fontSize}px ${appFont()}`;
    ctx.fillStyle = textObj.color;
    // Arabic text is laid out right to left from the tapped point's end.
    ctx.direction = /[؀-ۿ]/.test(textObj.text) ? 'rtl' : 'ltr';
    ctx.textAlign = 'center';
    ctx.fillText(textObj.text, textObj.x, textObj.y);
    ctx.restore();
  };

  const drawRemoteStroke = (drawing) => {
    const canvas = canvasRef.current;
    if (!canvas || !drawing) return;
    drawSegment(canvas.getContext('2d'), drawing.from, drawing.to, {
      color: drawing.color,
      width: drawing.lineWidth,
      tool: drawing.tool
    });
  };

  /** Remember the sheet as it is now, so the next change can be undone. */
  const pushHistory = () => {
    const canvas = canvasRef.current;
    if (!canvas || !canvas.width || !canvas.height) return;
    try {
      const ctx = canvas.getContext('2d');
      historyRef.current.push({
        data: ctx.getImageData(0, 0, canvas.width, canvas.height),
        width: canvas.width,
        height: canvas.height
      });
      if (historyRef.current.length > MAX_UNDO) historyRef.current.shift();
      setCanUndo(true);
    } catch (error) {
      // A tainted or zero-size canvas cannot be snapshotted; undo just skips it.
    }
  };

  const undo = useCallback(() => {
    const canvas = canvasRef.current;
    const snapshot = historyRef.current.pop();
    setCanUndo(historyRef.current.length > 0);
    if (!canvas || !snapshot) return;
    const ctx = canvas.getContext('2d');
    if (snapshot.width === canvas.width && snapshot.height === canvas.height) {
      ctx.putImageData(snapshot.data, 0, 0);
      return;
    }
    // The sheet was resized since: scale the snapshot onto it.
    const buffer = document.createElement('canvas');
    buffer.width = snapshot.width;
    buffer.height = snapshot.height;
    buffer.getContext('2d').putImageData(snapshot.data, 0, 0);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(buffer, 0, 0, canvas.width, canvas.height);
    ctx.restore();
  }, []);

  const wipe = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  };

  // ---------------------------------------------------------------------------
  // Multiplayer (optional: server/drawingServer.js)
  // ---------------------------------------------------------------------------
  const handleWebSocketMessage = (data) => {
    switch (data.type) {
      case 'init':
        setCurrentUser({ id: data.userId, username, role: selectedRole });
        setUsers(data.users || []);
        (data.canvasState?.drawings || []).forEach((drawing) => drawRemoteStroke(drawing));
        (data.canvasState?.texts || []).forEach((textObj) => drawText(textObj));
        break;
      case 'userJoined':
        setUsers((prev) => [...prev, data.user]);
        break;
      case 'userLeft':
        setUsers((prev) => prev.filter((u) => u.id !== data.userId));
        setRemoteCursors((prev) => {
          const updated = { ...prev };
          delete updated[data.userId];
          return updated;
        });
        break;
      case 'draw':
        drawRemoteStroke(data.drawing);
        break;
      case 'addText':
        drawText(data.text);
        break;
      case 'clear':
        wipe();
        break;
      case 'cursorMove':
        setRemoteCursors((prev) => ({
          ...prev,
          [data.userId]: { username: data.username, role: data.role, position: data.position }
        }));
        break;
      default:
        break;
    }
  };
  const messageHandlerRef = useRef(handleWebSocketMessage);
  messageHandlerRef.current = handleWebSocketMessage;

  // The board tries the drawing server once. Without one (the usual case on a
  // single computer) it simply draws on this device; a missing server is not
  // an error the learner can do anything about, so it is not logged as one.
  useEffect(() => {
    if (!hasJoined || typeof WebSocket === 'undefined') return undefined;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = process.env.REACT_APP_WS_URL || `${protocol}//${window.location.hostname}:8080`;
    let ws;
    let closedByUs = false;

    try {
      ws = new WebSocket(wsUrl);
    } catch (error) {
      setIsConnected(false);
      return undefined;
    }
    wsRef.current = ws;

    ws.onopen = () => {
      setIsConnected(true);
      ws.send(JSON.stringify({ type: 'join', username, role: selectedRole }));
    };
    ws.onmessage = (event) => {
      try {
        messageHandlerRef.current(JSON.parse(event.data));
      } catch (error) {
        console.warn('Drawing board: unreadable message from the server');
      }
    };
    ws.onerror = () => setIsConnected(false);
    ws.onclose = () => {
      if (!closedByUs) setIsConnected(false);
    };

    return () => {
      closedByUs = true;
      wsRef.current = null;
      try {
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) ws.close();
      } catch (error) {
        // Already closed.
      }
    };
  }, [hasJoined, username, selectedRole]);

  const send = (payload) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload));
  };

  // ---------------------------------------------------------------------------
  // Canvas sizing
  // ---------------------------------------------------------------------------
  /**
   * Size the canvas so one CSS pixel maps to one drawing unit.
   *
   * The backing store is measured from the CANVAS's layout box (clientWidth /
   * clientHeight — transform-independent, so a framer scale-in cannot skew
   * it), sized in device pixels, and the context scaled once, so all the
   * drawing code works in CSS pixels. Resizing a canvas clears it, so the old
   * picture is copied back, stretched to the new size.
   */
  const resizeCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cssWidth = canvas.clientWidth;
    const cssHeight = canvas.clientHeight;
    if (!cssWidth || !cssHeight) return;

    const dpr = window.devicePixelRatio || 1;
    const nextWidth = Math.round(cssWidth * dpr);
    const nextHeight = Math.round(cssHeight * dpr);
    if (canvas.width === nextWidth && canvas.height === nextHeight) return;

    const previous = canvas.width && canvas.height
      ? (() => {
          const buffer = document.createElement('canvas');
          buffer.width = canvas.width;
          buffer.height = canvas.height;
          buffer.getContext('2d').drawImage(canvas, 0, 0);
          return { buffer, width: canvas.width, height: canvas.height };
        })()
      : null;

    canvas.width = nextWidth;
    canvas.height = nextHeight;

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (previous) {
      ctx.drawImage(previous.buffer, 0, 0, previous.width, previous.height, 0, 0, cssWidth, cssHeight);
    }
  };

  // A callback ref: the canvas only exists once the board is open, so a mount
  // effect would find it null. Observing the element covers toolbar wrapping,
  // fullscreen and window resizes alike.
  const resizeObserverRef = useRef(null);
  const attachCanvas = useCallback((node) => {
    canvasRef.current = node;
    resizeObserverRef.current?.disconnect();
    resizeObserverRef.current = null;
    if (!node) return;
    resizeCanvas();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => resizeCanvas());
      observer.observe(node);
      resizeObserverRef.current = observer;
    }
  }, []);

  // devicePixelRatio changes (zoom, another monitor) do not resize the element.
  useEffect(() => {
    const onResize = () => resizeCanvas();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      resizeObserverRef.current?.disconnect();
    };
  }, []);

  // ---------------------------------------------------------------------------
  // Pointer input — one path for mouse, finger and stylus
  // ---------------------------------------------------------------------------
  const getEventCoordinates = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width ? canvas.clientWidth / rect.width : 1;
    const scaleY = rect.height ? canvas.clientHeight / rect.height : 1;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  };

  const handlePointerDown = (e) => {
    if (!canvasRef.current) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (currentTool === 'text') {
      handleTextClick(e);
      return;
    }
    try { canvasRef.current.setPointerCapture(e.pointerId); } catch (error) { /* not capturable */ }
    pushHistory();
    const point = getEventCoordinates(e);
    drawingRef.current = true;
    lastDrawPoint.current = point;
    // A tap leaves a dot.
    drawSegment(canvasRef.current.getContext('2d'), point, point, { color: currentColor, width: lineWidth, tool: currentTool });
    send({ type: 'draw', drawing: { from: point, to: point, color: currentColor, lineWidth, tool: currentTool } });
  };

  const handlePointerMove = (e) => {
    if (canvasRef.current && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      send({ type: 'cursorMove', position: getEventCoordinates(e) });
    }
    if (!drawingRef.current || !canvasRef.current || currentTool === 'text') return;
    const point = getEventCoordinates(e);
    const from = lastDrawPoint.current || point;
    drawSegment(canvasRef.current.getContext('2d'), from, point, { color: currentColor, width: lineWidth, tool: currentTool });
    send({ type: 'draw', drawing: { from, to: point, color: currentColor, lineWidth, tool: currentTool } });
    lastDrawPoint.current = point;
  };

  const stopDrawing = () => {
    drawingRef.current = false;
    lastDrawPoint.current = null;
  };

  const handleTextClick = (e) => {
    const point = getEventCoordinates(e);
    // Keep the little text box inside the sheet, whichever edge was tapped.
    const width = containerRef.current?.clientWidth || 0;
    const x = width ? Math.min(Math.max(point.x, 136), Math.max(136, width - 136)) : point.x;
    // Near the top edge the box opens below the tap instead of above it.
    setTextPosition({ x, y: point.y, below: point.y < 150, drawX: point.x, drawY: point.y });
    setShowTextInput(true);
  };

  const closeTextInput = () => {
    setShowTextInput(false);
    setCurrentText('');
  };

  const addText = () => {
    const text = currentText.trim();
    if (!text) return;
    pushHistory();
    const newText = {
      text,
      x: textPosition.drawX ?? textPosition.x,
      y: textPosition.drawY ?? textPosition.y,
      color: currentColor,
      fontSize: Math.max(18, lineWidth * 6)
    };
    drawText(newText);
    send({ type: 'addText', text: newText });
    closeTextInput();
  };

  const clearCanvas = () => {
    pushHistory();
    wipe();
    send({ type: 'clear' });
  };

  // Ctrl/Cmd+Z undoes, Escape closes the text box.
  useEffect(() => {
    if (!hasJoined) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape' && showTextInput) {
        event.preventDefault();
        closeTextInput();
        return;
      }
      const target = event.target;
      if (target && /^(INPUT|TEXTAREA)$/.test(target.tagName)) return;
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && (event.key === 'z' || event.key === 'Z')) {
        event.preventDefault();
        undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hasJoined, showTextInput, undo]);

  /** Save as a PNG on a white sheet (a transparent PNG opens black in many viewers). */
  const downloadDrawing = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(canvas, 0, 0);
    const link = document.createElement('a');
    link.download = ar ? 'رسمتي.png' : 'my-drawing.png';
    link.href = out.toDataURL('image/png');
    link.click();
  };

  const toggleFullscreen = () => {
    const element = boardRef.current;
    if (!element) return;
    if (!document.fullscreenElement) {
      const request = element.requestFullscreen || element.webkitRequestFullscreen;
      if (request) {
        Promise.resolve(request.call(element)).catch(() => {
          // Not allowed here (e.g. inside a frame): the board still works.
        });
      }
    } else {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) Promise.resolve(exit.call(document)).catch(() => {});
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, []);

  const handleJoinSession = () => {
    if (username.trim()) setHasJoined(true);
  };

  if (!hasJoined) {
    return (
      <div className="collaborative-drawing-board">
        <div className="drawing-header">
          <h2 className="drawing-title">{ar ? 'لوحة الرسم' : 'Drawing board'}</h2>
          <p className="drawing-subtitle">
            {ar ? 'اكتب اسمك ليراه من يرسم معك' : 'Add your name so others drawing with you can see it'}
          </p>
        </div>

        <form
          className="join-session-container"
          onSubmit={(e) => { e.preventDefault(); handleJoinSession(); }}
        >
          <label className="join-title" htmlFor="drawing-username">{ar ? 'اسمك' : 'Your name'}</label>
          <input
            id="drawing-username"
            type="text"
            className="username-input"
            autoComplete="given-name"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
          <button type="submit" className="join-btn" disabled={!username.trim()}>
            {ar ? 'ابدأ الرسم' : 'Start drawing'}
          </button>
        </form>
      </div>
    );
  }

  const fullscreenLabel = ar
    ? (isFullscreen ? 'خروج من ملء الشاشة' : 'ملء الشاشة')
    : (isFullscreen ? 'Exit full screen' : 'Full screen');

  const colourName = (value) => {
    const entry = COLOURS.find((c) => c.value === value);
    return entry ? (ar ? entry.ar : entry.en) : value;
  };

  return (
    <div className={`collaborative-drawing-board ${isFullscreen ? 'fullscreen' : ''}`} ref={boardRef}>
      <div className="drawing-header">
        <h2 className="drawing-title">{ar ? 'لوحة الرسم' : 'Drawing board'}</h2>
        <p className="drawing-subtitle">
          {ar ? 'ارسم واكتب بالعربية، وحدك أو مع صفّك' : 'Draw and write in Arabic, on your own or with your class'}
        </p>
      </div>

      <div className="user-presence">
        <div className="presence-row">
          <div className="users-list">
            <div className={`user-badge ${selectedRole}`}>
              {selectedRole === 'teacher'
                ? <GraduationCap size={16} strokeWidth={1.75} aria-hidden="true" />
                : <User size={16} strokeWidth={1.75} aria-hidden="true" />}
              <bdi>{username}</bdi> ({ar ? 'أنت' : 'you'})
            </div>
            {users.filter((u) => u.id !== currentUser?.id).map((user) => (
              <div key={user.id} className={`user-badge ${user.role}`}>
                {user.role === 'teacher'
                  ? <GraduationCap size={16} strokeWidth={1.75} aria-hidden="true" />
                  : <User size={16} strokeWidth={1.75} aria-hidden="true" />}
                <bdi>{user.username}</bdi>
              </div>
            ))}
          </div>
          <div className="connection-status" role="status">
            <span className={`status-dot ${isConnected ? '' : 'disconnected'}`} aria-hidden="true" />
            {isConnected
              ? (ar ? 'متصل، يرى الآخرون رسمك' : 'Connected, others can see your drawing')
              : (ar ? 'ترسم على هذا الجهاز' : 'Drawing on this device')}
          </div>
        </div>
      </div>

      <div className="drawing-toolbar">
        <div className="tool-section">
          <h3 className="section-title">{ar ? 'الأدوات' : 'Tools'}</h3>
          <div className="tool-buttons" role="group" aria-label={ar ? 'الأدوات' : 'Tools'}>
            {[
              { id: 'pen', Icon: Pencil, en: 'Pen', arLabel: 'قلم' },
              { id: 'eraser', Icon: Eraser, en: 'Eraser', arLabel: 'ممحاة' },
              { id: 'text', Icon: Type, en: 'Text', arLabel: 'نص' }
            ].map(({ id, Icon, en, arLabel }) => (
              <button
                key={id}
                type="button"
                className={`tool-btn ${currentTool === id ? 'active' : ''}`}
                onClick={() => { setCurrentTool(id); if (id !== 'text') closeTextInput(); }}
                aria-pressed={currentTool === id}
                aria-label={ar ? arLabel : en}
                title={ar ? arLabel : en}
              >
                <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                <span className="tool-label">{ar ? arLabel : en}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="tool-section">
          <h3 className="section-title">{ar ? 'الألوان' : 'Colors'}</h3>
          <div className="color-palette" role="group" aria-label={ar ? 'الألوان' : 'Colors'}>
            {COLOURS.map((color) => (
              <button
                type="button"
                key={color.value}
                className={`color-btn ${currentColor === color.value ? 'active' : ''}`}
                style={{ backgroundColor: color.value, '--swatch': color.value }}
                onClick={() => {
                  setCurrentColor(color.value);
                  if (currentTool === 'eraser') setCurrentTool('pen');
                }}
                title={ar ? color.ar : color.en}
                aria-label={ar ? color.ar : color.en}
                aria-pressed={currentColor === color.value}
              />
            ))}
          </div>
        </div>

        <div className="tool-section">
          <h3 className="section-title" id="drawing-width-label">{ar ? 'السُّمك' : 'Thickness'}</h3>
          <div className="width-row">
            <input
              type="range"
              min="1"
              max="12"
              value={lineWidth}
              onChange={(e) => setLineWidth(parseInt(e.target.value, 10))}
              className="width-slider"
              aria-labelledby="drawing-width-label"
            />
            <span
              className="width-preview"
              aria-hidden="true"
              style={{ width: `${Math.max(4, lineWidth * 2)}px`, height: `${Math.max(4, lineWidth * 2)}px`, backgroundColor: currentTool === 'eraser' ? 'transparent' : currentColor }}
            />
          </div>
        </div>

        <div className="tool-section">
          <h3 className="section-title">{ar ? 'الإجراءات' : 'Actions'}</h3>
          <div className="action-buttons">
            <button
              type="button"
              className="action-btn undo-btn"
              onClick={undo}
              disabled={!canUndo}
              title={ar ? 'تراجع (Ctrl+Z)' : 'Undo (Ctrl+Z)'}
              aria-label={ar ? 'تراجع' : 'Undo'}
            >
              <Undo2 size={16} strokeWidth={1.75} className="drawing-dir-icon" aria-hidden="true" />
              <span className="action-label">{ar ? 'تراجع' : 'Undo'}</span>
            </button>
            <button type="button" className="action-btn clear-btn" onClick={clearCanvas} aria-label={ar ? 'امسح الكل' : 'Clear all'} title={ar ? 'امسح الكل' : 'Clear all'}>
              <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
              <span className="action-label">{ar ? 'امسح الكل' : 'Clear all'}</span>
            </button>
            <button type="button" className="action-btn download-btn" onClick={downloadDrawing} aria-label={ar ? 'احفظ صورة' : 'Save picture'} title={ar ? 'احفظ صورة' : 'Save picture'}>
              <Download size={16} strokeWidth={1.75} aria-hidden="true" />
              <span className="action-label">{ar ? 'احفظ صورة' : 'Save picture'}</span>
            </button>
            <button type="button" className="action-btn fullscreen-btn" onClick={toggleFullscreen} aria-label={fullscreenLabel} title={fullscreenLabel}>
              {isFullscreen
                ? <Minimize2 size={16} strokeWidth={1.75} aria-hidden="true" />
                : <Maximize2 size={16} strokeWidth={1.75} aria-hidden="true" />}
              <span className="action-label">{fullscreenLabel}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="canvas-container" ref={containerRef}>
        <canvas
          ref={attachCanvas}
          className="drawing-canvas"
          role="img"
          aria-label={ar ? `لوحة الرسم، القلم ${colourName(currentColor)}` : `Drawing sheet, pen color ${colourName(currentColor)}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={stopDrawing}
          onPointerCancel={stopDrawing}
          onLostPointerCapture={stopDrawing}
          style={{ cursor: currentTool === 'text' ? 'text' : 'crosshair' }}
        />

        {/* Remote cursors */}
        {Object.entries(remoteCursors).map(([userId, cursor]) => (
          <div
            key={userId}
            className="remote-cursor"
            style={{ left: cursor.position?.x || 0, top: cursor.position?.y || 0 }}
          >
            <div className={`remote-cursor-label ${cursor.role === 'teacher' ? 'is-teacher' : 'is-student'}`}>
              <bdi>{cursor.username}</bdi>
            </div>
          </div>
        ))}

        {showTextInput && (
          <form
            className={`text-input-popup ${textPosition.below ? 'is-below' : ''}`}
            style={{ left: textPosition.x, top: textPosition.y }}
            onSubmit={(e) => { e.preventDefault(); addText(); }}
          >
            <input
              type="text"
              value={currentText}
              onChange={(e) => setCurrentText(e.target.value)}
              placeholder={ar ? 'اكتب هنا' : 'Type here'}
              aria-label={ar ? 'النص' : 'Text'}
              className="text-input"
              dir="auto"
              autoFocus
            />
            <div className="text-input-buttons">
              <button type="submit" className="text-add-btn" disabled={!currentText.trim()}>
                <Check size={16} strokeWidth={1.75} aria-hidden="true" />
                {ar ? 'أضف' : 'Add'}
              </button>
              <button type="button" onClick={closeTextInput} className="text-cancel-btn">
                <X size={16} strokeWidth={1.75} aria-hidden="true" />
                {ar ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="drawing-tips">
        <h3 className="tips-title">
          <Lightbulb size={18} strokeWidth={1.75} aria-hidden="true" />
          {ar ? 'نصائح' : 'Tips'}
        </h3>
        <ul className="tips-list">
          <li>{ar ? 'ارسم حرفاً تعلّمته اليوم، ثم ارسم شيئاً يبدأ به' : 'Draw a letter you learned today, then something that starts with it'}</li>
          <li>{ar ? 'اختر أداة النص ثم انقر على اللوحة لتكتب كلمة' : 'Pick the Text tool, then tap the sheet to write a word'}</li>
          <li>{ar ? 'أخطأت؟ اضغط «تراجع» لإلغاء آخر خطوة' : 'Made a mistake? Press Undo to take back the last step'}</li>
          <li>{ar ? 'احفظ رسمتك صورةً في أي وقت' : 'Save your drawing as a picture any time'}</li>
        </ul>
      </div>
    </div>
  );
};

export default CollaborativeDrawingBoard;

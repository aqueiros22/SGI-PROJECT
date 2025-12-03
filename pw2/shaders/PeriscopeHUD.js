import * as THREE from 'three';


class PeriscopeHUD {
    constructor(options = {}) {
        const {
            fontSize = 24,
            color = '#00ff66',
            fontFamily = 'monospace'
        } = options;

        this.fontSize = fontSize;
        this.color = color;
        this.fontFamily = fontFamily;

        // Create spritesheet for digits and characters
        this.charMap = {};
        this.charWidth = 0;
        this.charHeight = 0;
        this.spritesheetTexture = null;
        
        // Create the spritesheet
        this.createSpritesheet();

        // HUD container (will be a CSS overlay or canvas)
        this.container = null;
        this.canvas = null;
        this.ctx = null;

        // Current coordinates
        this.coordinates = { x: 0, y: 0, z: 0 };
        this.heading = 0;
        this.depth = 0;
        this.speed = 0;
        this.depthReference = 100; // Initial depth reference

        this.init();
    }

    /**
     * Creates a spritesheet texture with all characters needed
     */
    createSpritesheet() {
        const chars = '0123456789.-XYZHDEPTH:m° S';
        const cols = 8;
        const rows = Math.ceil(chars.length / cols);
        
        this.charWidth = 20;
        this.charHeight = 28;
        
        const canvas = document.createElement('canvas');
        canvas.width = cols * this.charWidth;
        canvas.height = rows * this.charHeight;
        const ctx = canvas.getContext('2d');

        // Background transparent
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Font settings
        ctx.font = `bold ${this.charHeight - 4}px ${this.fontFamily}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = this.color;

        // Add slight glow effect
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 4;

        // Draw each character
        for (let i = 0; i < chars.length; i++) {
            const col = i % cols;
            const row = Math.floor(i / cols);
            const x = col * this.charWidth + this.charWidth / 2;
            const y = row * this.charHeight + this.charHeight / 2;
            
            ctx.fillText(chars[i], x, y);
            
            // Store character position in map
            this.charMap[chars[i]] = {
                u: col * this.charWidth / canvas.width,
                v: 1 - (row + 1) * this.charHeight / canvas.height,
                w: this.charWidth / canvas.width,
                h: this.charHeight / canvas.height
            };
        }

        this.spritesheetTexture = new THREE.CanvasTexture(canvas);
        this.spritesheetTexture.minFilter = THREE.LinearFilter;
        this.spritesheetTexture.magFilter = THREE.LinearFilter;
        
        // Store canvas for potential updates
        this.spritesheetCanvas = canvas;
    }

    /**
     * Initialize the HUD overlay
     */
    init() {
        // Create canvas overlay for HUD text
        this.canvas = document.createElement('canvas');
        this.canvas.id = 'periscope-hud-canvas';
        this.canvas.style.position = 'absolute';
        this.canvas.style.top = '0';
        this.canvas.style.left = '0';
        this.canvas.style.pointerEvents = 'none';
        this.canvas.style.zIndex = '100';
        
        this.resize();
        
        document.body.appendChild(this.canvas);
        this.ctx = this.canvas.getContext('2d');

        // Handle resize
        window.addEventListener('resize', () => this.resize());
    }

    /**
     * Resize canvas to match window
     */
    resize() {
        if (this.canvas) {
            this.canvas.width = window.innerWidth;
            this.canvas.height = window.innerHeight;
        }
    }

    /**
     * Update coordinates from submarine position
     */
    updateCoordinates(submarine) {
        if (!submarine) return;
        
        this.coordinates.x = submarine.position.x;
        this.coordinates.y = submarine.position.y;
        this.coordinates.z = submarine.position.z;
        this.heading = submarine.heading !== undefined ? submarine.heading : submarine.rotation.y;
        this.depth = Math.max(0, this.depthReference - submarine.position.y); // Depth from reference 100
        this.speed = submarine.forwardSpeed !== undefined ? Math.abs(submarine.forwardSpeed) : 0;
    }


    drawSpritesheetText(text, x, y, scale = 1) {
        if (!this.ctx || !this.spritesheetCanvas) return;

        const charW = this.charWidth * scale;
        const charH = this.charHeight * scale;

        for (let i = 0; i < text.length; i++) {
            const char = text[i].toUpperCase();
            const charInfo = this.charMap[char];
            
            if (charInfo) {
                // Calculate source position in spritesheet
                const srcX = charInfo.u * this.spritesheetCanvas.width;
                const srcY = (1 - charInfo.v - charInfo.h) * this.spritesheetCanvas.height;
                const srcW = charInfo.w * this.spritesheetCanvas.width;
                const srcH = charInfo.h * this.spritesheetCanvas.height;

                // Draw character from spritesheet
                this.ctx.drawImage(
                    this.spritesheetCanvas,
                    srcX, srcY, srcW, srcH,
                    x + i * charW, y, charW, charH
                );
            }
        }
    }

    /**
     * Render the HUD
     */
    render(visible = true) {
        if (!this.ctx) return;

        // Clear canvas
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        if (!visible) return;

        const w = this.canvas.width;
        const h = this.canvas.height;
        const centerX = w / 2;
        const centerY = h / 2;

        // Calculate visible area (inside periscope circle)
        const radius = Math.min(w, h) * 0.42; // Match periscope shader radius

        const headingDeg = ((THREE.MathUtils.radToDeg(this.heading) % 360) + 360) % 360;
        const hdgStr = `H:${headingDeg.toFixed(0)}`;
        const depthStr = `DEPTH:${this.depth.toFixed(1)}m`;
        const speedStr = `SPD:${this.speed.toFixed(1)}`;

        // Positions for text (inside the circle)
        const scale = 0.9;
        const textY = centerY + radius * 0.65;
        const leftX = centerX - radius * 0.7;
        const rightX = centerX + radius * 0.2;

        // Draw coordinates on left side
        const xStr = `X:${this.coordinates.x.toFixed(1)}m`;
        const yStr = `Y:${this.coordinates.y.toFixed(1)}m`;
        const zStr = `Z:${this.coordinates.z.toFixed(1)}m`;
        this.drawSpritesheetText(xStr, leftX, textY - 60, scale);
        this.drawSpritesheetText(yStr, leftX, textY - 30, scale);
        this.drawSpritesheetText(zStr, leftX, textY, scale);
        
        // Draw heading, depth and speed on right side
        this.drawSpritesheetText(hdgStr, rightX, textY - 60, scale);
        this.drawSpritesheetText(speedStr, rightX, textY - 30, scale);
        this.drawSpritesheetText(depthStr, rightX, textY, scale);

    }

    /**
     * Show/hide the HUD
     */
    setVisible(visible) {
        if (this.canvas) {
            this.canvas.style.display = visible ? 'block' : 'none';
        }
    }

    /**
     * Dispose resources
     */
    dispose() {
        if (this.canvas && this.canvas.parentNode) {
            this.canvas.parentNode.removeChild(this.canvas);
        }
        if (this.spritesheetTexture) {
            this.spritesheetTexture.dispose();
        }
    }
}

export { PeriscopeHUD };

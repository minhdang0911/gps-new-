'use client';

import React from 'react';

function IkyMiniLogo({ x, y, scale = 1, tilt = 0 }) {
    return (
        <g transform={`translate(${x}, ${y}) rotate(${tilt}) scale(${scale})`}>
            <g transform="skewX(-14)">
                <path d="M5 0 H16 V15 Q16 20 11 20 H0 V5 Q0 0 5 0 Z" fill="#17a6e0" />
                <path d="M24 0 H35 V15 Q35 20 30 20 H19 V5 Q19 0 24 0 Z" fill="#5e2a84" />
                <path d="M43 0 H54 V15 Q54 20 49 20 H38 V5 Q38 0 43 0 Z" fill="#c21a7a" />
                <circle cx="8" cy="4.7" r="1.55" fill="#ffffff" />
                <rect x="6.9" y="7.8" width="2.2" height="8" rx="0.9" fill="#ffffff" />
                <path d="M22.5 4.5 H24.6 V9.6 L28.9 4.5 H31.5 L26.6 9.9 L31.5 15.8 H28.8 L25.5 11.4 L24.6 12.4 V15.8 H22.5 Z" fill="#ffffff" />
                <path d="M40.8 4.5 H43.3 L45.5 9.4 L47.7 4.5 H50.2 L46.6 11.4 V15.8 H44.4 V11.4 Z" fill="#ffffff" />
            </g>
        </g>
    );
}

function ScooterWheel({ cx, cy, isRear = false }) {
    const angles = [0, 72, 144, 216, 288];
    return (
        <g>
            <circle cx={cx} cy={cy} r="29" fill="#0f172a" />
            <circle cx={cx} cy={cy} r="24" stroke="#334155" strokeWidth="1.5" strokeDasharray="5 3" fill="none" />
            <circle cx={cx} cy={cy} r="19.5" fill="#e2e8f0" stroke="#475569" strokeWidth="2" />
            <circle cx={cx} cy={cy} r="15" fill="#f8fafc" />
            {angles.map((deg) => (
                <line
                    key={deg}
                    x1={cx}
                    y1={cy}
                    x2={cx + 14.5 * Math.cos((deg * Math.PI) / 180)}
                    y2={cy + 14.5 * Math.sin((deg * Math.PI) / 180)}
                    stroke="#64748b"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                />
            ))}
            <circle cx={cx} cy={cy} r="9" fill={isRear ? '#334155' : '#cbd5e1'} stroke="#475569" strokeWidth="1.6" />
            {!isRear && <path d={`M${cx - 9.5} ${cy - 7} Q${cx - 13.5} ${cy} ${cx - 9.5} ${cy + 7}`} stroke="#2563eb" strokeWidth="3.8" strokeLinecap="round" fill="none" />}
            <circle cx={cx} cy={cy} r="4.3" fill="#2563eb" />
            <circle cx={cx} cy={cy} r="1.7" fill="#ffffff" />
        </g>
    );
}

export default function IkyExpiredMascot({ size = 470 }) {
    const height = Math.round((size * 228) / 368);

    return (
        <div className="iky-exp-mascot-wrap" aria-hidden="true">
            <svg viewBox="16 20 368 228" width={size} height={height} fill="none" xmlns="http://www.w3.org/2000/svg" className="iky-exp-mascot-svg">
                <defs>
                    <linearGradient id="ikyRiderBgBlob" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#eff6ff" />
                        <stop offset="65%" stopColor="#dbeafe" />
                        <stop offset="100%" stopColor="#fff7ed" />
                    </linearGradient>
                    <linearGradient id="ikyMotoBody" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#3b82f6" />
                        <stop offset="55%" stopColor="#2563eb" />
                        <stop offset="100%" stopColor="#1e40af" />
                    </linearGradient>
                    <linearGradient id="ikyMotoShell" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#ffffff" />
                        <stop offset="100%" stopColor="#e2e8f0" />
                    </linearGradient>
                    <linearGradient id="ikyAmberBadge" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#fbbf24" />
                        <stop offset="55%" stopColor="#f59e0b" />
                        <stop offset="100%" stopColor="#ea580c" />
                    </linearGradient>
                    <linearGradient id="ikyJacket" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#38bdf8" />
                        <stop offset="100%" stopColor="#0284c7" />
                    </linearGradient>
                </defs>

                <path
                    d="M36 180 C20 132, 48 64, 126 50 C190 38, 240 66, 298 56 C356 46, 384 112, 362 178 C344 222, 66 226, 36 180 Z"
                    fill="url(#ikyRiderBgBlob)"
                />
                <line x1="26" y1="223" x2="374" y2="223" stroke="#cbd5e1" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="90" y1="229" x2="152" y2="229" stroke="#e2e8f0" strokeWidth="2" strokeLinecap="round" strokeDasharray="8 8" />
                <line x1="214" y1="229" x2="300" y2="229" stroke="#e2e8f0" strokeWidth="2" strokeLinecap="round" strokeDasharray="8 8" />

                <ellipse cx="52" cy="223" rx="26" ry="5" fill="#0f172a" opacity="0.12" />
                <ellipse cx="182" cy="223" rx="84" ry="6" fill="#0f172a" opacity="0.1" />
                <ellipse cx="322" cy="223" rx="28" ry="5" fill="#0f172a" opacity="0.12" />

                {/* EV Charging Station Pillar */}
                <g>
                    <rect x="31" y="213" width="42" height="10" rx="2.5" fill="#e2e8f0" stroke="#0f172a" strokeWidth="2" />
                    <rect x="34" y="106" width="36" height="107" rx="5" fill="#334155" stroke="#0f172a" strokeWidth="2" />
                    <rect x="42" y="106" width="28" height="107" rx="4" fill="url(#ikyMotoBody)" stroke="#0f172a" strokeWidth="2" />
                    <rect x="49" y="113" width="14" height="94" rx="2.5" fill="#0f172a" />
                    <rect x="52" y="117" width="8" height="3" rx="1.2" fill="#38bdf8" />
                    <rect x="51" y="124" width="10" height="13" rx="2" fill="#1e293b" stroke="#38bdf8" strokeWidth="1" />
                    <path d="M56 127 L54 130.5 L56.2 130.5 L55.4 134 L58.4 130 L56.2 130 Z" fill="#f59e0b" />
                    <rect x="52" y="152" width="8" height="14" rx="2" fill="#334155" stroke="#64748b" strokeWidth="1" />
                    <IkyMiniLogo x={49.5} y={182} scale={0.25} />
                </g>

                {/* Floating GPS Lock Badge */}
                <g transform="translate(152, 30)" className="iky-ev-lock-bob">
                    <path d="M28 54 C14 54 6 66 2 76" stroke="#93c5fd" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 4" />
                    <circle cx="28" cy="24" r="24" fill="url(#ikyAmberBadge)" stroke="#ffffff" strokeWidth="3" />
                    <rect x="20.5" y="13" width="15" height="12" rx="7.5" stroke="#ffffff" strokeWidth="2.8" fill="none" />
                    <rect x="18" y="21" width="20" height="15" rx="4" fill="#ffffff" />
                    <circle cx="28" cy="28" r="2.4" fill="#ea580c" />
                </g>

                {/* Detailed Electric Scooter */}
                <g>
                    <ScooterWheel cx={120} cy={193} isRear />
                    <ScooterWheel cx={246} cy={193} />

                    <path d="M160 192 L149 221 L155 221" stroke="#334155" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                    <line x1="120" y1="193" x2="166" y2="176" stroke="#475569" strokeWidth="7" strokeLinecap="round" />
                    <path d="M136 178 L148 148" stroke="#94a3b8" strokeWidth="5" strokeLinecap="round" />
                    <path d="M138 172 L144 169 M140 165 L146 162 M142 158 L148 155" stroke="#2563eb" strokeWidth="2.2" strokeLinecap="round" />

                    <path d="M88 170 Q118 143 152 167" stroke="#0f172a" strokeWidth="4.5" strokeLinecap="round" fill="none" />
                    <rect x="85" y="164" width="6" height="9" rx="2" transform="rotate(14 88 168)" fill="#f97316" />

                    <line x1="214" y1="108" x2="246" y2="193" stroke="#334155" strokeWidth="8" strokeLinecap="round" />
                    <line x1="217" y1="112" x2="243" y2="184" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
                    <path d="M214 172 Q246 147 276 175 Q260 163 244 163 Q226 163 214 172 Z" fill="url(#ikyMotoShell)" stroke="#0f172a" strokeWidth="2" />

                    <path d="M154 185 L210 185 L228 118 L206 115 L186 160 L152 160 Z" fill="url(#ikyMotoShell)" stroke="#0f172a" strokeWidth="2.2" strokeLinejoin="round" />
                    <rect x="155" y="164" width="54" height="20" rx="5" fill="#0f172a" />
                    <line x1="162" y1="179" x2="202" y2="179" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
                    <rect x="160" y="169" width="9" height="5" rx="1.5" fill="#f59e0b" className="iky-ev-blink-warn" />
                    <rect x="171" y="169" width="9" height="5" rx="1.5" fill="#334155" />
                    <rect x="182" y="169" width="9" height="5" rx="1.5" fill="#334155" />
                    <path d="M200 167 L196 172 L199.5 172 L198 177 L204 171 L200.5 171 Z" fill="#38bdf8" />

                    <path d="M94 139 Q132 122 178 134 L166 171 Q122 175 90 156 Z" fill="url(#ikyMotoBody)" stroke="#0f172a" strokeWidth="2.2" strokeLinejoin="round" />
                    <path d="M100 143 Q135 134 170 142" stroke="#93c5fd" strokeWidth="1.6" fill="none" opacity="0.7" />
                    <IkyMiniLogo x={115} y={144} scale={0.7} tilt={-1.5} />

                    <rect x="87" y="140" width="10" height="8" rx="3" fill="#ef4444" stroke="#0f172a" strokeWidth="1.6" />
                    <path d="M90 128 Q102 120 116 127" stroke="#475569" strokeWidth="4.2" strokeLinecap="round" fill="none" />
                    <path d="M104 128 Q138 119 174 129 Q178 137 166 140 L108 139 Q100 136 104 128 Z" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
                    <path d="M114 132 Q140 128 166 134" stroke="#475569" strokeWidth="1.4" strokeDasharray="3 3" fill="none" />

                    <path d="M214 82 Q226 74 234 94 L218 98 Z" fill="#1e293b" opacity="0.85" stroke="#0f172a" strokeWidth="1.6" />
                    <path d="M206 100 L236 106 Q246 138 233 164 L202 164 Q206 132 206 100 Z" fill="url(#ikyMotoBody)" stroke="#0f172a" strokeWidth="2.2" strokeLinejoin="round" />
                    <path d="M220 107 L233 111 L236 118 L222 114 Z" fill="#38bdf8" />
                    <ellipse cx="238" cy="128" rx="6.5" ry="10" fill="#fde68a" stroke="#0f172a" strokeWidth="2" />
                    <ellipse cx="239" cy="128" rx="3" ry="5.5" fill="#ffffff" opacity="0.7" />

                    <path d="M214 102 L205 84 L190 82" stroke="#1e293b" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
                    <line x1="194" y1="87" x2="184" y2="89" stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round" />
                    <line x1="211" y1="84" x2="223" y2="67" stroke="#475569" strokeWidth="2.5" strokeLinecap="round" />
                    <ellipse cx="227" cy="65" rx="9" ry="5.5" transform="rotate(-18 227 65)" fill="#1e293b" stroke="#0f172a" strokeWidth="1.6" />
                </g>

                {/* Charging Cable from Charging Pillar into Scooter */}
                <path d="M70 158 C84 180, 90 218, 134 214 C156 212, 160 184, 158 175" stroke="#0f172a" strokeWidth="4.2" strokeLinecap="round" fill="none" />
                <rect x="152" y="168" width="11" height="10" rx="2.5" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.6" />

                {/* Rider Holding Mobile App with Blocked Red X */}
                <g className="iky-ev-rider-bob">
                    <rect x="308" y="168" width="11" height="44" rx="5.5" fill="#1e293b" />
                    <rect x="325" y="168" width="11" height="44" rx="5.5" fill="#1e293b" />
                    <path d="M302 210 Q312 206 322 212 L322 221 L300 221 Q298 214 302 210 Z" fill="#ffffff" stroke="#0f172a" strokeWidth="2" />
                    <path d="M323 212 Q333 206 343 210 Q346 214 344 221 L323 221 Z" fill="#ffffff" stroke="#0f172a" strokeWidth="2" />

                    <path d="M300 122 C300 112, 342 112, 342 122 L348 172 L296 172 Z" fill="url(#ikyJacket)" stroke="#0f172a" strokeWidth="2.2" strokeLinejoin="round" />
                    <line x1="321" y1="118" x2="321" y2="171" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />

                    {/* Arms holding phone in front */}
                    <path d="M301 128 Q284 140 286 150" stroke="#0284c7" strokeWidth="11" strokeLinecap="round" fill="none" />
                    <path d="M340 128 Q346 144 316 150" stroke="#0284c7" strokeWidth="11" strokeLinecap="round" fill="none" />

                    {/* Smartphone with IKY App & Red X */}
                    <g transform="translate(278, 124) rotate(-8 14 21)">
                        <rect x="0" y="0" width="28" height="44" rx="5" fill="#0f172a" stroke="#334155" strokeWidth="1.4" />
                        <rect x="2.5" y="3.5" width="23" height="36" rx="3" fill="#eff6ff" />
                        <rect x="2.5" y="3.5" width="23" height="7" rx="2" fill="#2563eb" />
                        <line x1="5" y1="18" x2="23" y2="23" stroke="#cbd5e1" strokeWidth="1.6" />
                        <line x1="15" y1="12" x2="11" y2="33" stroke="#cbd5e1" strokeWidth="1.6" />
                        <rect x="2.5" y="33.5" width="23" height="6" rx="1.5" fill="#ffffff" />
                        <circle cx="24" cy="4" r="9.5" fill="#ef4444" stroke="#ffffff" strokeWidth="2.2" />
                        <path d="M20.5 0.5 L27.5 7.5 M27.5 0.5 L20.5 7.5" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
                    </g>

                    <circle cx="283" cy="149" r="5.5" fill="#fde6d8" stroke="#0f172a" strokeWidth="1.6" />
                    <circle cx="311" cy="150" r="5.5" fill="#fde6d8" stroke="#0f172a" strokeWidth="1.6" />

                    {/* Rider head looking gently toward phone */}
                    <rect x="315" y="104" width="12" height="12" rx="5" fill="#f5d0b5" />
                    <circle cx="321" cy="86" r="24" fill="url(#ikyMotoBody)" stroke="#0f172a" strokeWidth="2.2" />
                    <path d="M300 82 C300 68, 336 68, 338 86 C338 104, 326 110, 314 109 C304 108, 299 96, 300 82 Z" fill="#fde6d8" stroke="#0f172a" strokeWidth="2" />
                    <path d="M299 72 Q318 62 338 72" stroke="#93c5fd" strokeWidth="5" strokeLinecap="round" fill="none" />

                    <g className="iky-ev-human-blink">
                        <circle cx="309" cy="89" r="2.7" fill="#0f172a" />
                        <circle cx="324" cy="89" r="2.7" fill="#0f172a" />
                    </g>
                    <path d="M305 81 L312 79.5" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" />
                    <path d="M322 79.5 L329 81" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" />
                    <ellipse cx="305" cy="95" rx="3.6" ry="2" fill="#fda4af" opacity="0.8" />
                    <ellipse cx="328" cy="95" rx="3.6" ry="2" fill="#fda4af" opacity="0.8" />
                    <path d="M312 98 Q317 101 322 98" stroke="#0f172a" strokeWidth="1.9" strokeLinecap="round" fill="none" />
                </g>
            </svg>
        </div>
    );
}

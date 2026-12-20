interface TopDownGuardSpriteProps {
  x: number;
  y: number;
  /** Direction of movement in degrees (0 = East / +X, 90 = South / +Y) */
  headingDeg: number;
  /** Continuous phase in radians driving foot & arm stride */
  walkPhase: number;
  name: string;
  badgeLabel?: string;
  uniformColor?: string;
  accentColor?: string;
  isMoving?: boolean;
  sosActive?: boolean;
  scale?: number;
}

/**
 * Straight-down (nadir / drone) animated SVG security officer viewed from directly above the head.
 * Forward direction in local space is +X so rotate(headingDeg) aligns visor, arms, and stride with travel.
 */
export function TopDownGuardSprite({
  x,
  y,
  headingDeg,
  walkPhase,
  name,
  uniformColor = '#112437',
  accentColor = '#C7922E',
  isMoving = true,
  sosActive = false,
  scale = 1,
}: TopDownGuardSpriteProps) {
  const amp = isMoving ? 1 : 0.08;
  const stride = Math.sin(walkPhase) * 6.8 * amp;
  const armSwing = -stride * 0.78;
  const shoulderSway = Math.sin(walkPhase) * 4.5 * amp;
  const headBob = Math.cos(walkPhase * 2) * 0.45 * amp;

  const leftFootX = stride;
  const rightFootX = -stride;
  const leftArmX = armSwing;
  const rightArmX = -armSwing;

  const coneColor = sosActive ? '#D93F3C' : accentColor;

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale})`}
      className="pointer-events-none"
      aria-label={`Petugas berjalan ${name}`}
    >
      {/* Subtle ground radar ring directly underneath officer */}
      <circle
        r="19"
        fill="none"
        stroke={sosActive ? '#D93F3C' : '#FFFFFF'}
        strokeWidth="2"
        strokeOpacity="0.88"
        className="animate-radar-ring"
      />
      <circle
        r="17"
        fill={sosActive ? '#D93F3C' : '#112437'}
        fillOpacity="0.22"
        stroke={sosActive ? '#D93F3C' : accentColor}
        strokeWidth="1.4"
        strokeOpacity="0.72"
      />

      {/* Rotated Top-Down Overhead Body */}
      <g transform={`rotate(${headingDeg})`}>
        {/* Gentle forward sight / flashlight heading cone */}
        <path
          d="M 10 0 L 42 -15 A 44 44 0 0 1 42 15 Z"
          fill={coneColor}
          fillOpacity={isMoving ? 0.22 : 0.12}
        />

        {/* Ground cast shadow angled slightly toward bottom-left (matches satellite shadows) */}
        <ellipse
          cx="-3"
          cy="4"
          rx="11"
          ry="13"
          fill="#07111A"
          fillOpacity="0.34"
        />

        {/* Walking boots (peeking under shoulders during stride) */}
        <g transform={`rotate(${shoulderSway * 0.4})`}>
          {/* Left Boot */}
          <ellipse
            cx={leftFootX}
            cy="-5.2"
            rx="5.2"
            ry="2.9"
            fill="#1D2730"
            stroke="#090F15"
            strokeWidth="0.9"
          />
          {/* Right Boot */}
          <ellipse
            cx={rightFootX}
            cy="5.2"
            rx="5.2"
            ry="2.9"
            fill="#1D2730"
            stroke="#090F15"
            strokeWidth="0.9"
          />
        </g>

        {/* Torso, swinging arms & shoulders */}
        <g transform={`rotate(${shoulderSway})`}>
          {/* Left Arm + Hand */}
          <g transform={`translate(${leftArmX}, -10.2)`}>
            <rect
              x="-5.5"
              y="-2.6"
              width="11"
              height="5.2"
              rx="2.6"
              fill={uniformColor}
              stroke="#FFFFFF"
              strokeWidth="0.7"
              strokeOpacity="0.6"
            />
            <circle cx="5.2" cy="0" r="2.2" fill="#D9B08C" stroke="#8C6649" strokeWidth="0.5" />
          </g>

          {/* Right Arm + Hand */}
          <g transform={`translate(${rightArmX}, 10.2)`}>
            <rect
              x="-5.5"
              y="-2.6"
              width="11"
              height="5.2"
              rx="2.6"
              fill={uniformColor}
              stroke="#FFFFFF"
              strokeWidth="0.7"
              strokeOpacity="0.6"
            />
            <circle cx="5.2" cy="0" r="2.2" fill="#D9B08C" stroke="#8C6649" strokeWidth="0.5" />
          </g>

          {/* Security uniform broad shoulders / torso seen from above */}
          <rect
            x="-6.2"
            y="-10.6"
            width="12.4"
            height="21.2"
            rx="5.4"
            fill={sosActive ? '#B8322F' : uniformColor}
            stroke="#FFFFFF"
            strokeWidth="1.2"
          />

          {/* Subtle high-visibility shoulder stripes (BUJP guard uniform cue) */}
          <rect
            x="-1.2"
            y="-9.2"
            width="2.6"
            height="4"
            rx="0.8"
            fill={accentColor}
          />
          <rect
            x="-1.2"
            y="5.2"
            width="2.6"
            height="4"
            rx="0.8"
            fill={accentColor}
          />

          {/* Shoulder radio mic clip (left shoulder) */}
          <rect x="2.2" y="-7.6" width="2.4" height="2.8" rx="0.6" fill="#0B131B" />
        </g>

        {/* Overhead Head + Security Peaked Cap (visor points strictly forward +X) */}
        <g transform={`translate(${headBob}, 0)`}>
          {/* Cap visor / brim pointing forward */}
          <path
            d="M 2.5 -4.8 Q 10.8 0 2.5 4.8 L 1.2 0 Z"
            fill="#0A141F"
            stroke="#FFFFFF"
            strokeWidth="0.6"
            strokeOpacity="0.45"
          />
          {/* Head / Cap crown */}
          <circle
            cx="0"
            cy="0"
            r="5.8"
            fill={sosActive ? '#D93F3C' : '#1A2D42'}
            stroke="#FFFFFF"
            strokeWidth="1.25"
          />
          {/* Top-center cap badge highlight */}
          <circle cx="2.8" cy="0" r="1.25" fill={accentColor} />
          {/* Crown stitching detail */}
          <circle
            cx="-0.5"
            cy="0"
            r="3.1"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.22"
            strokeWidth="0.7"
          />
        </g>
      </g>

      {/* Upright Name Tag hovering neatly above officer head (never rotates) */}
      <g transform="translate(0, -25)">
        <rect
          x={-Math.max(36, name.length * 3.1 + 10)}
          y="-9"
          width={Math.max(72, name.length * 6.2 + 20)}
          height="17"
          rx="5"
          fill={sosActive ? '#D93F3C' : '#112437'}
          fillOpacity="0.92"
          stroke="#FFFFFF"
          strokeWidth="0.9"
        />
        <text
          x="0"
          y="2.6"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="8.8"
          fontWeight="600"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          {name}
        </text>
      </g>
    </g>
  );
}

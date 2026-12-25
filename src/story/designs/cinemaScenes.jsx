// The cinemas, drawn. 800 by 440, cropped at the sides to fit, so what matters stays between x 180 and 620.
// `cinema-light` marks what comes up once when the slide opens.

const times = (n, draw) => Array.from({ length: n }, (_, i) => draw(i))

const Svg = ({ children }) => (
  <svg className="cinema-scene arrive-picture" viewBox="0 0 800 440" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{children}</svg>
)

const Stars = ({ at }) => at.map(([x, y, r = 2]) => <circle key={`${x} ${y}`} cx={x} cy={y} r={r} fill="#f1e6d2" />)

/** Lettering on a sign, never wider than the sign. */
const Sign = ({ x, y, size, fill = '#f1e6d2', width, children }) => (
  <text x={x} y={y} textAnchor="middle" fontFamily="Young Serif, Georgia, serif" fontSize={size} fill={fill} textLength={width} lengthAdjust="spacingAndGlyphs" style={{ fontVariantNumeric: 'lining-nums' }}>{children}</text>
)

/** A seated head and shoulders, seen from behind. */
const Head = ({ x, y, r = 16, fill = '#0a0807' }) => (
  <g fill={fill}>
    <circle cx={x} cy={y} r={r} />
    <path d={`M${x - r * 1.6} ${y + r * 2.4}q${r * 0.2}-${r * 1.5} ${r * 1.6}-${r * 1.5}t${r * 1.6} ${r * 1.5}z`} />
  </g>
)

const car = ([x, y, fill]) => (
  <g key={x} transform={`translate(${x} ${y})`}>
    <path d="M14 0c5-16 14-21 30-21s27 6 32 21z" fill={fill} />
    <rect y="-2" width="94" height="24" rx="10" fill={fill} />
    <path d="M25-2c3-10 9-14 20-14v14zM50-16c11 0 19 4 22 14H50z" fill="#0a0f1a" />
    <circle cx="7" cy="8" r="4" fill="#ecd9a0" />
    <circle cx="87" cy="8" r="4" fill="#ecd9a0" />
    <path d="M14 22h16v6H14zM64 22h16v6H64z" fill="#05070c" />
  </g>
)

const DriveIn = () => (
  <Svg>
    <rect width="800" height="440" fill="#101a2e" />
    <Stars at={[[30, 90], [96, 150], [150, 84], [214, 130], [236, 76], [330, 82], [440, 74], [566, 90], [604, 190], [680, 84], [744, 140], [190, 210], [560, 140], [60, 230], [770, 250]]} />
    <circle cx="580" cy="66" r="26" fill="#ecd9a0" />
    <circle cx="569" cy="59" r="22" fill="#101a2e" />
    <path d="M0 272q120-44 230-14t240-20t330-6v208H0z" fill="#0c1424" />
    <path d="M70 272V190q0-14 13-14t13 14v30h8v-18q9-10 16 0v30h-24v40zM690 270v-60q10-14 20 0v60z" fill="#0c1424" />
    <path d="M290 236v62M510 236v62" stroke="#4a3c33" strokeWidth="10" />
    <rect x="236" y="100" width="328" height="150" fill="#14100e" stroke="#4a3c33" strokeWidth="9" />
    <g className="cinema-light">
      <rect x="241" y="105" width="318" height="140" fill="#f1e6d2" />
      <path d="M245 240l84-72 52 40 60-66 114 98z" fill="#2f1147" />
      <circle cx="318" cy="142" r="19" fill="#9e1b1b" />
    </g>
    <rect y="296" width="800" height="144" fill="#090e19" />
    {[[212, 328, '#9e1b1b'], [353, 318, '#80522a'], [494, 330, '#1f4a38'], [70, 336, '#4a2c1c'], [640, 322, '#263a42'], [276, 384, '#233a5c'], [434, 386, '#6b0f16']].map(car)}
  </Svg>
)

const Palace = () => (
  <Svg>
    <rect width="800" height="440" fill="#2a1220" />
    {times(16, (i) => <path key={i} d={`M${i * 52 - 10} 0v440`} stroke="#341828" strokeWidth="22" />)}
    <path d="M232 440V150q0-84 168-84t168 84v290z" fill="#e8c36a" />
    <path d="M246 440V154q0-72 154-72t154 72v286z" fill="#14100e" />
    <g className="cinema-light">
      <rect x="270" y="146" width="260" height="150" fill="#f1e6d2" />
      <path d="M400 262c-42-26-56-46-44-64 11-15 34-12 44 6 10-18 33-21 44-6 12 18-2 38-44 64z" fill="#9e1b1b" />
    </g>
    <path d="M246 100h62q4 120-20 196 6 40 14 70h-56zM554 100h-62q-4 120 20 196-6 40-14 70h56z" fill="#9e1b1b" />
    <path d="M262 104q6 110-8 190M284 104q4 100-10 186M538 104q-6 110 8 190M516 104q-4 100 10 186" stroke="#7a1212" strokeWidth="7" fill="none" />
    <path d="M262 296h40M498 296h40" stroke="#e8c36a" strokeWidth="9" />
    <path d="M246 100q38 52 77 0q38 52 77 0q39 52 77 0q39 52 77 0V82H246z" fill="#b72626" />
    {times(19, (i) => {
      const a = Math.PI * (1 - i / 18)
      return <circle key={i} cx={(400 + Math.cos(a) * 161).toFixed(1)} cy={(150 - Math.sin(a) * 76).toFixed(1)} r="4" fill="#fff3c4" />
    })}
    {[120, 680].map((x) => (
      <g key={x} fill="#fff3c4">
        <path d={`M${x} 180v60`} stroke="#e8c36a" strokeWidth="6" />
        <circle cx={x} cy="172" r="46" fill="#e8c36a" opacity=".12" />
        <circle cx={x - 20} cy="176" r="11" />
        <circle cx={x} cy="162" r="11" />
        <circle cx={x + 20} cy="176" r="11" />
      </g>
    ))}
    <rect y="340" width="800" height="100" fill="#14100e" />
    {[[350, 8, 164], [404, 9, 128]].map(([y, n, x0]) => times(n, (i) => <rect key={`${y} ${i}`} x={x0 + i * 62} y={y} width="52" height={n === 8 ? 50 : 58} rx="18" fill="#6b0f16" />))}
    <Head x={376} y={340} r={17} />
    <Head x={418} y={342} />
  </Svg>
)

const Planetarium = () => (
  <Svg>
    <rect width="800" height="440" fill="#0b0f22" />
    <Stars at={[[60, 90], [130, 180], [90, 300], [700, 110], [752, 230], [660, 70], [160, 70], [640, 200]]} />
    <path d="M180 344C180 30 620 30 620 344z" fill="#162352" />
    <path d="M180 344C180 30 620 30 620 344M290 344C290 30 510 30 510 344M400 110v234M206 230q194-44 388 0M250 160q150-36 300 0" stroke="#3b4d8f" strokeWidth="2.5" fill="none" />
    <g className="cinema-light">
      <Stars at={[[250, 240], [268, 190], [300, 140, 3], [356, 120], [430, 128], [505, 150, 3], [548, 212], [566, 276], [232, 300], [340, 230, 1.5], [455, 262, 1.5], [372, 178, 1.5]]} />
      <path d="M300 140l56-20 74 8 75 22" stroke="#e8c36a" strokeWidth="2" fill="none" />
      <circle cx="470" cy="208" r="40" fill="#d07712" />
      <ellipse cx="470" cy="208" rx="68" ry="14" fill="none" stroke="#ecd9a0" strokeWidth="7" transform="rotate(-16 470 208)" />
      <path d="M434 194a40 40 0 0 1 72 0z" fill="#d07712" />
      <circle cx="322" cy="196" r="17" fill="#8fbccb" />
      <path d="M258 116l42 14" stroke="#f1e6d2" strokeWidth="3" strokeLinecap="round" opacity=".6" />
    </g>
    <rect y="340" width="800" height="100" fill="#090c18" />
    <path d="M180 344h440" stroke="#e8c36a" strokeWidth="6" />
    <g fill="#1b2444">
      <path d="M386 344l-6-44h40l-6 44z" />
      <circle cx="400" cy="292" r="22" />
      <path d="M362 280l76 24-6 16-76-24z" />
    </g>
    {[[372, 8, 150], [420, 9, 122]].map(([y, n, x0]) => times(n, (i) => (
      <g key={`${y} ${i}`}>
        <path d={`M${x0 + i * 64} ${y + 44}v-26q4-18 26-18t26 18v26z`} fill="#233a5c" />
        {i % 3 === 1 && <circle cx={x0 + i * 64 + 26} cy={y} r="13" fill="#05070c" />}
      </g>
    )))}
  </Svg>
)

const Matinee = ({ sign }) => (
  <Svg>
    <rect width="800" height="440" fill="#1f5560" />
    {times(14, (i) => <path key={i} d={`M400 60L${-300 + i * 110} 440h55z`} fill="#24626e" />)}
    <rect x="216" y="84" width="368" height="44" rx="6" fill="#b72626" />
    {times(13, (i) => <path key={i} d={`M${216 + i * 28.3} 128l14 18 14-18z`} fill={i % 2 ? '#f1e6d2' : '#b72626'} />)}
    <Sign x={400} y={116} size={28} width={320}>{sign}</Sign>
    <rect x="232" y="156" width="336" height="166" rx="18" fill="#14100e" stroke="#e8a21a" strokeWidth="10" />
    <g className="cinema-light">
      <rect x="237" y="161" width="326" height="156" rx="13" fill="#f1e6d2" />
      <path d="M237 290q70-60 150-14t176-24v52q0 13-13 13H250q-13 0-13-13z" fill="#6da34d" />
      <circle cx="512" cy="200" r="24" fill="#e2a21a" />
      <ellipse cx="352" cy="244" rx="46" ry="50" fill="#e0703a" />
      <path d="M314 214l-8-38 34 20zM390 214l8-38-34 20z" fill="#e0703a" />
      <circle cx="336" cy="234" r="11" fill="#fff" />
      <circle cx="368" cy="234" r="11" fill="#fff" />
      <circle cx="338" cy="236" r="5" fill="#1c1512" />
      <circle cx="366" cy="236" r="5" fill="#1c1512" />
      <path d="M332 262q20 20 40 0z" fill="#6b0f16" />
    </g>
    {[[150, 150, '#e0703a'], [176, 214, '#e2a21a'], [656, 160, '#8fbccb'], [628, 232, '#b72626']].map(([x, y, fill]) => (
      <g key={x}>
        <path d={`M${x} ${y + 34}q-12 26 6 60`} stroke="#f1e6d2" strokeWidth="2" fill="none" />
        <ellipse cx={x} cy={y} rx="28" ry="34" fill={fill} />
      </g>
    ))}
    <rect y="344" width="800" height="96" fill="#14333a" />
    {[[356, 8, 160, '#e2a21a'], [400, 9, 128, '#e0703a']].map(([y, n, x0, fill]) => times(n, (i) => (
      <g key={`${y} ${i}`}>
        <circle cx={x0 + i * 62 + 22} cy={y - 2 + (i % 2) * 5} r="14" fill="#0b1f23" />
        <rect x={x0 + i * 62} y={y + 8} width="46" height="40" rx="14" fill={fill} />
      </g>
    )))}
    <path d="M232 346l8-44h40l8 44z" fill="#f1e6d2" />
    <path d="M246 302l3 44M262 302v44M278 302l-3 44" stroke="#b72626" strokeWidth="6" />
    {[[244, 298], [256, 290], [268, 294], [278, 300], [262, 300]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="9" fill="#ffe9a8" />)}
  </Svg>
)

/** A street lamp's pool of light, a marquee, an umbrella and a lot of rain. */
const LateShow = () => (
  <Svg>
    <rect width="800" height="440" fill="#121a24" />
    <path d="M0 350V130h90V80h70v270zM640 350V110h80V60h80v290z" fill="#0c121a" />
    <rect x="232" y="70" width="336" height="280" fill="#231b26" />
    <rect x="222" y="58" width="356" height="18" fill="#3a2b3a" />
    <path
      d={times(70, (i) => `M${(i * 131) % 800} ${(i * 97) % 400}l-9 26`).join('')}
      stroke="#a9c4d8" strokeWidth="2.5" strokeLinecap="round" opacity=".5"
    />
    <g className="cinema-light">
      <rect x="244" y="92" width="312" height="84" rx="10" fill="#f1e6d2" stroke="#b72626" strokeWidth="9" />
      <Sign x={400} y={150} size={46} fill="#1c1512" width={260}>LATE SHOW</Sign>
      {times(12, (i) => <circle key={i} cx={258 + i * 25.8} cy="188" r="5" fill="#fff3c4" />)}
      <rect x="330" y="214" width="140" height="136" fill="#e8c36a" />
      <path d="M400 214v136M330 250h140" stroke="#231b26" strokeWidth="7" />
    </g>
    <g fill="#14100e" stroke="#e8c36a" strokeWidth="4">
      <rect x="254" y="222" width="54" height="80" />
      <rect x="492" y="222" width="54" height="80" />
    </g>
    <path d="M269 280l12-34 12 34zM519 240a16 16 0 1 0 .1 0z" fill="#8fbccb" />
    <rect y="350" width="800" height="90" fill="#090d13" />
    <path d="M330 350h140l34 90H296z" fill="#e8c36a" opacity=".16" />
    <path d="M204 350V140q0-22 24-22" stroke="#4a5561" strokeWidth="8" fill="none" />
    <path d="M228 118l-44 232h96z" fill="#fff3c4" opacity=".09" />
    <circle cx="229" cy="122" r="11" fill="#fff3c4" />
    <g transform="translate(-44 0)">
      <path d="M509 292q75-96 150 0q-19-15-37.5 0q-19-15-37.5 0q-19-15-37.5 0q-19-15-37.5 0z" fill="#b72626" />
      <path d="M584 244v-10M584 284v66" stroke="#f1e6d2" strokeWidth="4" />
      <circle cx="568" cy="312" r="17" fill="#05070b" />
      <path d="M546 300q22-24 44 0z" fill="#05070b" />
      <path d="M548 400l6-58q14-18 30 0l8 58z" fill="#05070b" />
      <path d="M557 398v22M580 398v22" stroke="#05070b" strokeWidth="11" />
    </g>
    <path d="M250 372h70M356 396h96M520 426h90M196 410h50" stroke="#a9c4d8" strokeWidth="3" strokeLinecap="round" opacity=".35" />
  </Svg>
)

const BOOKS = ['#9e1b1b', '#1f4a38', '#233a5c', '#d07712', '#8fbccb', '#80522a', '#f1e6d2']

/** Shelves of books, a screen on a stand, and members in armchairs. */
const Library = () => (
  <Svg>
    <rect width="800" height="440" fill="#3a271c" />
    {[14, 110, 186, 556, 632, 708].map((x, bay) => (
      <g key={x}>
        <rect x={x} y="28" width="68" height="330" fill="#1d120c" />
        {times(4, (row) => (
          <g key={row}>
            {times(5, (i) => {
              const n = bay * 3 + row * 5 + i * 2
              const height = 46 + (n % 4) * 7
              return <rect key={i} x={x + 5 + i * 12} y={104 + row * 82 - height} width="10" height={height} fill={BOOKS[(n + i) % BOOKS.length]} />
            })}
            <rect x={x} y={104 + row * 82} width="68" height="7" fill="#80522a" />
          </g>
        ))}
      </g>
    ))}
    <path d="M400 62V46M300 302l-26 56M500 302l26 56" stroke="#80522a" strokeWidth="7" />
    <rect x="270" y="62" width="260" height="14" rx="6" fill="#80522a" />
    <rect x="280" y="76" width="240" height="226" fill="#14100e" />
    <g className="cinema-light">
      <rect x="292" y="88" width="216" height="202" fill="#f1e6d2" />
      {/* An open book */}
      <path d="M400 162q-34-22-76-8v76q42-14 76 8q34-22 76-8v-76q-42-14-76 8z" fill="#fff" stroke="#6b0f16" strokeWidth="5" />
      <path d="M400 162v76M338 172q24-6 46 4M338 192q24-6 46 4M416 176q22-10 46-4M416 196q22-10 46-4" stroke="#6b0f16" strokeWidth="4" fill="none" />
      <Sign x={400} y={132} size={26} fill="#1c1512" width={130}>Tonight</Sign>
    </g>
    <rect y="358" width="800" height="82" fill="#22150e" />
    {[232, 568].map((x) => (
      <g key={x}>
        <circle cx={x} cy="264" r="50" fill="#e8c36a" opacity=".16" />
        <path d={`M${x} 264v94`} stroke="#14100e" strokeWidth="6" />
        <path d={`M${x - 26} 272l12-30h28l12 30z`} fill="#1f4a38" />
        <path d={`M${x - 26} 272h52`} stroke="#fff3c4" strokeWidth="5" />
      </g>
    ))}
    {[222, 340, 458].map((x) => (
      <g key={x}>
        <Head x={x + 60} y={344} r={19} />
        <path d={`M${x + 10} 440v-70q0-20 50-20t50 20v70z`} fill="#6b0f16" />
        <path d={`M${x} 440v-48q14-16 24 0v48zM${x + 96} 440v-48q10-16 24 0v48z`} fill="#9e1b1b" />
      </g>
    ))}
  </Svg>
)

/** Searchlights, three screens under one roof and a red carpet. */
const Multiplex = () => (
  <Svg>
    <rect width="800" height="440" fill="#141233" />
    <Stars at={[[60, 50], [130, 110], [300, 40], [470, 62], [700, 46], [748, 130], [400, 24], [566, 30]]} />
    <g className="cinema-light" fill="#fff3c4" opacity=".22">
      <path d="M232 200L150 0h86zM568 200L564 0h86z" />
      <path d="M300 200L330 0h70zM500 200L400 0h70z" />
    </g>
    <rect x="150" y="160" width="500" height="200" fill="#2b2358" />
    <rect x="212" y="128" width="376" height="62" rx="8" fill="#b72626" stroke="#e8c36a" strokeWidth="5" />
    <Sign x={400} y={171} size={34} width={320}>OPENING NIGHT</Sign>
    {[196, 340, 484].map((x, i) => (
      <g key={x}>
        <rect x={x} y="208" width="120" height="44" fill="#14100e" />
        <Sign x={x + 60} y={240} size={30} fill="#e8c36a">{i + 1}</Sign>
        <rect x={x + 8} y="264" width="104" height="96" fill="#e8c36a" />
        <path d={`M${x + 60} 264v96`} stroke="#2b2358" strokeWidth="7" />
        <path d={`M${x + 46} 306v22M${x + 74} 306v22`} stroke="#2b2358" strokeWidth="6" strokeLinecap="round" />
      </g>
    ))}
    {times(20, (i) => <circle key={i} cx={162 + i * 25} cy="200" r="4" fill="#fff3c4" />)}
    <rect y="360" width="800" height="80" fill="#0b0a1c" />
    <path d="M340 360h120l70 80H270z" fill="#b72626" />
    {[[312, 372], [270, 410]].map(([x, y]) => (
      <g key={x}>
        <path d={`M${x} ${y}q-18 20-42 28M${800 - x} ${y}q18 20 42 28`} stroke="#9e1b1b" strokeWidth="8" fill="none" />
        <path d={`M${x} ${y}v34M${800 - x} ${y}v34`} stroke="#e8c36a" strokeWidth="7" />
        <circle cx={x} cy={y} r="8" fill="#e8c36a" />
        <circle cx={800 - x} cy={y} r="8" fill="#e8c36a" />
      </g>
    ))}
    <Head x={214} y={372} r={17} fill="#05040d" />
    <Head x={590} y={374} r={17} fill="#05040d" />
  </Svg>
)

/** A screen on a roof at dusk: the city behind, a water tower, string lights and deck chairs. */
const Rooftop = () => (
  <Svg>
    <rect width="800" height="440" fill="#4a2b52" />
    <rect y="150" width="800" height="80" fill="#7a3a55" />
    <rect y="230" width="800" height="110" fill="#b85a4a" />
    <path d="M0 340V210h60v-50h54v80h56v-60h40v160zM560 340V190h46v-70h56v90h44v-40h50v60h44v110z" fill="#2a1a36" />
    <g fill="#ffe9a8">
      {[[20, 232], [78, 180], [92, 214], [186, 206], [574, 214], [626, 146], [640, 176], [720, 196], [766, 252], [132, 262]].map(([x, y]) => <rect key={`${x} ${y}`} x={x} y={y} width="9" height="13" />)}
    </g>
    <path d="M596 190l8-44M652 190l-8-44M600 166l48 20" stroke="#1a1024" strokeWidth="5" />
    <path d="M590 146V96l34-22 34 22v50z" fill="#1a1024" />
    <path d="M262 340V128M538 340V128" stroke="#1a1024" strokeWidth="9" />
    <rect x="248" y="116" width="304" height="176" fill="#14100e" />
    <g className="cinema-light">
      <rect x="258" y="126" width="284" height="156" fill="#f1e6d2" />
      <circle cx="400" cy="204" r="54" fill="#e2a21a" />
      <circle cx="380" cy="188" r="8" fill="#1c1512" />
      <circle cx="420" cy="188" r="8" fill="#1c1512" />
      <path d="M368 214q32 46 64 0z" fill="#6b0f16" />
    </g>
    <path d="M150 340V60M650 340V60" stroke="#1a1024" strokeWidth="6" />
    <path d="M150 66q125 66 250 8q125 58 250-8" stroke="#1a1024" strokeWidth="3" fill="none" />
    {[[180, 80], [224, 94], [268, 100], [312, 96], [356, 86], [444, 86], [488, 96], [532, 100], [576, 94], [620, 80]].map(([x, y]) => (
      <g key={x}>
        <circle cx={x} cy={y + 7} r="14" fill="#ffd978" opacity=".25" />
        <circle cx={x} cy={y + 7} r="7" fill="#ffe9a8" />
      </g>
    ))}
    <rect y="340" width="800" height="100" fill="#21132a" />
    <rect y="340" width="800" height="12" fill="#6b3a42" />
    {[[206, '#1f8a8a'], [308, '#e2a21a'], [430, '#e0703a'], [532, '#8fbccb']].map(([x, fill]) => (
      <g key={x}>
        <path d={`M${x} 430l62-58M${x + 62} 430l-62-40`} stroke="#80522a" strokeWidth="7" />
        <Head x={x + 31} y={352} r={15} fill="#0d0712" />
        <path d={`M${x + 4} 376h54l-6 36q-21 14-42 0z`} fill={fill} />
      </g>
    ))}
  </Svg>
)

/** A small picture house on a street corner, with its awning, ticket window and posters. */
const Corner = () => (
  <Svg>
    <rect width="800" height="440" fill="#24435c" />
    <Stars at={[[50, 60], [120, 130], [206, 54], [610, 40], [690, 110], [760, 60]]} />
    <path d="M0 360V220h90v-40h104v180zM606 360V230h94v-50h100v180z" fill="#193046" />
    <path d="M214 360V110h50V84h60V58h152v26h60v26h50v250z" fill="#b8694a" />
    <path d="M204 110h392M254 84h292" stroke="#f1e6d2" strokeWidth="10" />
    <g className="cinema-light">
      <rect x="264" y="118" width="272" height="78" rx="8" fill="#f1e6d2" stroke="#1c1512" strokeWidth="6" />
      <Sign x={400} y={153} size={30} fill="#1c1512" width={232}>PICTURE HOUSE</Sign>
      <Sign x={400} y={183} size={20} fill="#9e1b1b" width={160}>NOW SHOWING</Sign>
      {times(11, (i) => <circle key={i} cx={270 + i * 26} cy="106" r="5" fill="#fff3c4" />)}
      <rect x="360" y="250" width="80" height="110" fill="#ffe9a8" />
    </g>
    <path d="M400 250v110M360 250h80v110h-80z" stroke="#1f4a38" strokeWidth="8" fill="none" />
    <path d="M232 212h336l18 34H214z" fill="#1f4a38" />
    {times(6, (i) => <path key={i} d={`M${232 + i * 61} 212h30l3 34h-31z`} fill="#f1e6d2" />)}
    {times(12, (i) => <path key={i} d={`M${214 + i * 31} 246a15.5 13 0 0 0 31 0z`} fill={i % 2 ? '#f1e6d2' : '#1f4a38'} />)}
    {[240, 496].map((x, i) => (
      <g key={x}>
        <rect x={x} y="270" width="64" height="82" fill={i ? '#233a5c' : '#9e1b1b'} stroke="#f1e6d2" strokeWidth="5" />
        {i ? <path d="M504 340l20-44 12 24 8-12 8 32z" fill="#e8c36a" /> : <circle cx="272" cy="306" r="18" fill="#e8c36a" />}
      </g>
    ))}
    {/* The ticket booth */}
    <rect x="308" y="268" width="48" height="92" rx="4" fill="#80522a" />
    <rect x="314" y="290" width="36" height="34" fill="#ffe9a8" />
    <circle cx="332" cy="306" r="8" fill="#14100e" />
    <path d="M320 324q12-20 24 0z" fill="#14100e" />
    <rect x="304" y="326" width="56" height="7" fill="#f1e6d2" />
    <Sign x={332} y={283} size={12} width={38}>TICKETS</Sign>
    <rect y="360" width="800" height="80" fill="#3c4650" />
    <rect y="396" width="800" height="44" fill="#1d252d" />
    <path d="M40 420h70M190 420h70M340 420h70M490 420h70M640 420h70" stroke="#f1e6d2" strokeWidth="6" opacity=".5" />
    <path d="M192 376V190" stroke="#14100e" strokeWidth="7" />
    <circle cx="192" cy="184" r="34" fill="#fff3c4" opacity=".16" />
    <circle cx="192" cy="184" r="13" fill="#fff3c4" />
    <path d="M610 376v-84" stroke="#4a2c1c" strokeWidth="12" />
    <circle cx="610" cy="270" r="40" fill="#2f6b45" />
    <circle cx="634" cy="300" r="24" fill="#2f6b45" />
  </Svg>
)

/** The drawing for each cinema id. */
export const SCENES = {
  'drive-in': DriveIn, palace: Palace, planetarium: Planetarium, matinee: Matinee,
  'late-show': LateShow, library: Library, multiplex: Multiplex, rooftop: Rooftop, corner: Corner,
}

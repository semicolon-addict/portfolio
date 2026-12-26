// Everything the site says. Edit this file to change the words; no 3D code needed.
// Projects can also have:  code: 'https://…', demo: 'https://…', image: 'file-in-public.jpg'
export const NAME = 'Rugved Dhable'
export const ROLE = 'Full-stack developer from Pune'
export const ASK = 'Interested to know more?' // the message over his head
export const EMAIL = 'rugveddhable@gmail.com'
export const LINKEDIN = 'https://www.linkedin.com/in/rugved-dhable'
export const GITHUB = '' // add the address here and the link appears
export const FIVERR = 'https://www.fiverr.com/rugved_dhabale' // opened by Freelance
export const RESUME = 'Rugved_S_Dhable.pdf' // a file in public/, downloaded by Full-time

export const SKILLS = [
  { title: 'Embedded', mood: 'focused', text: 'Gateway firmware on ESP32 and Raspberry Pi, from the pins up to the cloud.', items: ['C', 'C++', 'ESP32', 'ESP-IDF', 'Raspberry Pi', 'GPIO', 'UART', 'I2C', 'SPI', 'MQTT', 'MODBUS', 'CAN', 'BACnet'] },
  { title: 'Full stack', mood: 'confident', text: 'APIs, databases and the pages in front of them.', items: ['Java', 'Spring Boot', 'Spring Security', 'React', 'Node.js', 'Express', 'MongoDB', 'MySQL', 'PostgreSQL', 'Redis', 'Docker', 'AWS'] },
  { title: 'Python', mood: 'playful', text: 'Services, computer vision and the glue in between.', items: ['FastAPI', 'Flask', 'OpenCV', 'REST APIs', 'SQLite'] },
  { title: 'C and OpenGL', mood: 'amazed', text: 'Windows and graphics without an engine in the way.', items: ['OpenGL', 'Win32 API', 'WGL', 'Linux', 'Bash'] },
  { title: 'Debugging', mood: 'exhausted', text: 'Finding the real cause, however long it takes.', items: ['Root-cause analysis', 'Latency, memory and power benchmarks', 'JUnit 5', 'Mockito', 'Postman', 'Swagger'] },
]

export const PROJECTS = [
  {
    tab: 'Embedded', mood: 'focused',
    items: [
      { title: 'IoT gateway firmware', note: 'At Integrated Active Monitoring', text: 'Firmware architecture for ESP32 and Raspberry Pi gateways that connect field devices to the cloud.', tools: ['C', 'ESP32', 'Raspberry Pi', 'MQTT', 'MODBUS', 'CAN', 'BACnet'] },
      { title: 'Hackathon hardware', note: 'Winner, Pre-Smart India Hackathon, 2023-24 and 2024-25', text: 'IoT systems that join sensors and microcontrollers to answer real problem statements.', tools: ['C', 'C++', 'Sensors', 'Microcontrollers'] },
    ],
  },
  {
    tab: 'Full stack', mood: 'confident',
    items: [
      { title: 'Ticket Manager', text: 'A ticketing platform, designed and deployed in Docker containers across Clever Cloud and Render.', tools: ['Java', 'Spring Boot', 'MySQL', 'Docker'] },
      { title: 'Employee Management System', text: 'An employee management app with a FastAPI back end, a React front end and hand-written SQL.', tools: ['FastAPI', 'React', 'SQLite'] },
    ],
  },
  {
    tab: 'Python', mood: 'playful',
    items: [
      { title: 'AI drone detection', note: 'Final year project', text: 'Real-time computer vision that takes live data from IoT devices and shows what it finds.', tools: ['Python', 'OpenCV', 'REST APIs'] },
      { title: 'Containerized gateway service', note: 'At Integrated Active Monitoring', text: 'A Raspberry Pi gateway service in Docker, built on design patterns so new devices are easy to add.', tools: ['Python', 'Docker', 'Raspberry Pi'] },
    ],
  },
  {
    tab: 'C and OpenGL', mood: 'amazed',
    items: [
      { title: 'Audio-reactive 3D visualizer', note: 'In progress', text: 'Reads frequency and pitch from sound, so a 3D object can move with the highs and lows.', tools: ['C', 'Win32 API', 'OpenGL'] },
      { title: 'Systems programming suite', text: 'A Linux character device driver, a process memory inspector, a multithreaded FTP server and a virtual file system.', tools: ['C', 'C++', 'Linux'] },
    ],
  },
]

export const JOBS = [
  {
    company: 'Integrated Active Monitoring', role: 'Full-stack developer, embedded systems and IoT', dates: 'May 2026 to now', mood: 'proud',
    points: ['Owns the IoT gateway firmware architecture on ESP32 and Raspberry Pi.', 'Implements and tunes MQTT, CAN, BACnet and MODBUS between devices and the cloud.', 'Mentors junior engineers and leads root-cause analysis on production issues.'],
  },
  {
    company: 'Crbix Solutions', role: 'Software developer', dates: 'August 2025 to April 2026', mood: 'eager',
    points: ['Built and deployed back-end services with Java, Spring Boot and Docker on Linux.', 'Developed and documented REST APIs, with automated tests in JUnit 5 and Mockito.'],
  },
  {
    company: 'Design', role: 'Wanna look for experience? Look at this website!', dates: 'Since you started scrolling', mood: 'confident',
    points: ['3D character: my own face, because stock avatars have no beard game.', 'Interaction design: hover the contact links and I change my glasses. Extremely necessary.', 'Interface design: a whole macOS desktop, no MacBook required.'],
  },
]
export const MORE = [
  { title: 'B.E. in Electronics and Computer Engineering', text: 'University of Pune, 2021 to 2025. CGPA 8.10 out of 10.' },
  { title: 'All India Rank 7, Innerve 8', text: 'National-level hackathon.' },
  { title: 'Winner, Pre-Smart India Hackathon', text: 'Hardware category, 2023-24 and 2024-25.' },
]

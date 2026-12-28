// Every fact on the site lives here, taken from the two résumés.
// bits: the few facts shown in the room, each on its own object as [figure, words]. points: the full story, on the card.
export const person = {
  name: 'Joshley Wong',
  line: ['Computer engineering at UW–Madison.', 'Circuit boards, firmware and robots that walk.'],
  email: 'jwong64@wisc.edu',
  linkedin: 'https://www.linkedin.com/in/joshleywong',
  github: 'https://github.com/Jwong64',
  resumes: [
    { label: 'Hardware résumé', href: './resume/joshley-wong-hardware.pdf' },
    { label: 'Software and AI résumé', href: './resume/joshley-wong-software-ai.pdf' },
  ],
};

export const school = {
  name: 'University of Wisconsin–Madison', degree: 'B.S. Computer Engineering', date: 'Expected May 2029', place: 'Madison, WI',
  courses: ['Computer Architecture', 'Data Structures', 'Algorithms', 'Digital Systems', 'Calculus I–III'],
  points: ['Coursework: Computer Architecture, Data Structures, Algorithms, Digital System Fundamentals, Calculus I–III.'],
};

export const jobs = [
  { id: 'job0', org: 'Sector67', role: 'Electrical Engineering Intern', place: 'Madison, WI', date: 'May to July 2026',
    bits: [['100+', 'custom circuit boards'], ['38+', 'client and government requests'], ['', 'Schematic to production-ready layout']],
    points: ['Designed 100+ custom PCBs in EasyEDA and KiCad for 38+ real-world client and government requests, translating functional requirements into schematics and production-ready board layouts.',
      'Fabricated and iterated PCB prototypes using CNC routing and Fusion 360, troubleshooting electrical and mechanical design issues through testing and revision.',
      'Delivered custom hardware with a 95% client satisfaction rate, balancing technical requirements, manufacturability and end-user needs.'] },
  { id: 'job1', org: 'Mercor', role: 'Senior Domain Expert', place: 'Remote', date: 'April to May 2026',
    bits: [['', 'Ranked the answers of frontier language models'], ['', 'Wrote the reasoning behind every call'], ['95%+', 'QA audit score']],
    points: ['Accelerated RLHF pipeline alignment velocity by 20%, working independently to rank complex, multi-domain generalist workflows.',
      'Maintained a 95%+ QA audit score, exposing subtle gaps in reasoning and writing precise rationales.',
      'Earned a merit-based promotion to the elite data integrity tier, auditing intricate prompt engineering workflows.'] },
  { id: 'job2', org: 'Portable UV Sanitization System', role: 'Lead Development Engineer', place: 'Jakarta, Indonesia', date: 'August 2023 to May 2025',
    bits: [['12', 'machines across 3 clinics'], ['', 'Light instead of chemicals'], ['34%', 'more patient capacity']],
    points: ['Designed and deployed 12 semi-autonomous UV sanitization systems across 3 clinics, replacing chemical-based sterilization.',
      'Developed a custom PCB and control firmware to automate sterilization cycles, and stress-tested the logic to reach 100% compliance with medical safety standards.',
      'Turned feedback from medical professionals into technical requirements, contributing to a 34% improvement in patient-capacity efficiency through faster room turnover.'] },
  { id: 'job3', org: 'Crystal Star Balls Inc.', role: 'Lead Operations Intern', place: 'Jakarta, Indonesia', date: 'June to August 2024',
    bits: [['', 'Found the bottlenecks in a plastic molding line'], ['11%', 'more output'], ['45%', 'better material efficiency']],
    points: ['Analyzed industrial plastic molding machinery to find mechanical bottlenecks, with process improvements that increased production output by 11%.',
      'Optimized raw-material feeding, improving material efficiency by 45% while reducing manufacturing waste.',
      'Wrote a technical optimization proposal that cut projected operating costs by the equivalent of 7 full-time wages.'] },
];

export const projects = [
  { id: 'robot', org: 'WiscoHumanoids', role: 'Robotics and machine learning', place: 'Madison, WI', date: 'February 2026', link: ['wiscohumanoids.com', 'https://wiscohumanoids.com'],
    bits: [['', 'The university’s first humanoid robot deployment'], ['', 'Learning to walk in simulation first']],
    points: ['Coordinating the university’s first-ever humanoid robot deployment, managing modular development across the legs, torso, arms and head teams.',
      'Conducting ML research and MuJoCo simulations to develop robust bipedal locomotion and validate hardware-in-the-loop performance.',
      'Audited the codebase behind the locomotion simulation to find and fix algorithmic gaps in reasoning.'] },
  { id: 'hand', org: 'MetaBionic', role: 'Onshape, Arduino/C++, myoelectric sensor, PWM', place: 'Madison, WI', date: 'July 2025',
    bits: [['', 'Low cost, 3D printed'], ['', 'Turns muscle signals into grips']],
    points: ['Engineered a low-cost, high-fidelity bionic hand for people with upper-limb disabilities, with a focus on anthropomorphic looks and durability.',
      'Developed a coordination system that uses myoelectric sensors and servo motors to translate muscle signals into precise finger grip patterns and gestures.',
      'Designed every mechanical component in Onshape, optimizing for 3D-printing tolerances and multi-material assembly.'] },
  { id: 'clock', org: 'ReplicaLab', role: 'KiCad, Fusion 360, Arduino/C++', place: 'Madison, WI', date: 'November 2025',
    bits: [['', 'A 1:1 replica of a retro alarm clock'], ['', 'Real-time clock module inside']],
    points: ['Engineered a 1:1 hardware replica of a retro-style alarm clock, using CAD modeling and an RTC (real-time clock) module for logic.',
      'Optimized 3D-printing tolerances over 3 iterations, then finished it by hand: support removal, sanding and sculpting.'] },
  { id: 'horror', org: '3D horror game', role: 'Unity, Java, 3D modelling', place: 'MedTech Ideathon, Jakarta', date: 'March 2026',
    bits: [['', 'Led a team of six'], ['', 'From first idea to investor pitch']],
    points: ['Led a 6-member team from ideation through development and the final investor pitch of an original first-person 3D horror game.',
      'Worked across animation, 3D modeling, visual effects and gameplay design in Unity.',
      'Led storyboarding and project planning to coordinate the technical and creative work.'] },
  { id: 'fallacy', org: 'AI Logic Fallacy Benchmark', role: 'Open source. Python, JSON, LLM evaluation', place: 'Madison, WI', date: 'January 2026',
    wall: ['Every pool has tiles.', 'This room has tiles.', 'So this room is a pool.'],
    flip: ['That is affirming the consequent.', 'I tested whether five frontier models could spot it.'],
    points: ['Designed and ran a behavioral testing framework to evaluate 5 frontier LLMs on detecting subtle gaps in reasoning and structural fallacies in complex legal texts.',
      'Authored 50+ rigorous, multi-paragraph rationales by hand, without AI writing tools, as the gold standard for model performance.'] },
];

export const skills = [
  { name: 'Programming', items: ['C++ and Arduino', 'Python', 'Java', 'JavaScript', 'SQL', 'Verilog', 'Assembly', 'HTML and CSS'] },
  { name: 'Embedded systems', items: ['ESP32', 'Arduino', 'PWM', 'I2C', 'Sensors', 'Servo control', 'Robotics', 'MuJoCo'] },
  { name: 'Electronics', items: ['PCB layout', 'Schematic capture', 'KiCad', 'EasyEDA', 'SMD soldering', 'Through-hole', 'Multimeters'] },
  { name: 'Design and fabrication', items: ['Onshape', 'Fusion 360', 'FDM 3D printing', 'CNC router and mill', 'Rapid prototyping'] },
  { name: 'AI evaluation and tools', items: ['RLHF', 'Prompt and stress testing', 'Data annotation', 'QA auditing', 'Error-log auditing', 'Git', 'APIs', 'Unity', 'Jira'] },
];

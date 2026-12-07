// ============================================================================
// OM'S-PROTFOLIO — SINGLE SOURCE OF TRUTH FOR ALL PERSONAL & TECH DATA
// Edit this file anytime to update your photo, bio, projects, achievements,
// future project ideas, GitHub, LinkedIn, and contact info.
// ============================================================================

import { STUDENT_PROFILE } from './student-profile.js';

export const PORTFOLIO_DATA = {
  owner: {
  name: 'Om Pounekar',
  siteTag: 'Chess-Portfolio',
  avatarUrl: './assets/image.jpeg',
  email: 'ompounekar1513@gmail.com',
  availability: 'Open to Internships, Collaborations & Development Opportunities',
},

  trapdoor: {
    enabled: true,
    grid: [1, 1],
    colossusLines: [
      'Hey, you found the room. What would you like to know?',
    ],
  },

  // Decorative props on the isometric board (non-interactive)
  props: [
    {
      id: 'notebooks-prop',
      pieceType: 'books',
      grid: [1, 2], // Light square in foreground-left
    },
  ],

  // 7 Interactive Chess Pieces on the Isometric Board
  sections: [
    {
      id: 'about',
      label: 'About',
      title: 'About me',
      pieceType: 'king',
      grid: [0, 0], // Center dark square
      statusBadges: [
        { text: 'Student & aspiring developer', pulse: true },
        { text: 'Learning by building' },
      ],
      summary:
  "I am Om Pounekar, a Computer Science student passionate about programming, technology, and problem-solving. I am currently developing my skills in C++, Python, Artificial Intelligence, Machine Learning, and Web Development. I enjoy understanding how things work and learning by building practical projects. I independently developed JAN-DRISHTI V2, an AI-powered grievance intelligence platform, during the PromptWars × DevLinkHub hackathon. I believe in continuous learning, experimentation, and turning ideas into real-world solutions. My goal is to become a skilled software engineer and build technology that makes a meaningful difference.",
      studentProfile: {
        education: STUDENT_PROFILE.education,
        interests: STUDENT_PROFILE.interests,
      },
      actions: [
        { label: 'View Projects →', targetSection: 'projects' },
        { label: 'Explore Ideas →', targetSection: 'ideas' },
      ],
      links: [
        { label: 'Download Resume (PDF)', url: '#resume-placeholder', note: 'Replace with your resume link in src/data/portfolio.js' },
      ],
    },
    {
      id: 'projects',
      label: 'Projects',
      title: 'Projects',
      pieceType: 'queen',
      grid: [0, -2], // Upper-right dark square
      summary:
        'Selected systems, full-stack applications, and developer tools I designed and shipped. Pick any project to inspect its architecture and stack.',
      studentProfile: {
        skills: STUDENT_PROFILE.skills,
      },
      items: [
  {
    id: 'jan-drishti-v2',
    label: 'JAN-DRISHTI V2 — Grievance Intelligence',
    subtitle: 'Python · Streamlit · AI · Data Analytics',
    role: 'Independent Developer',
    year: '2026',
    stack: [
      'Python',
      'Streamlit',
      'Pandas',
      'NumPy',
      'Plotly',
      'Scikit-learn',
      'Google Gemini API'
    ],
    liveUrl: 'https://jan-drishti-v2-grievanceintelligence.streamlit.app/',
    repoUrl: 'https://github.com/ProjectsByOm/JAN-DRISHTI-V2',
    content: [
      {
        type: 'p',
        text: 'JAN-DRISHTI V2 is an AI-powered grievance intelligence platform designed to analyze public complaints, detect recurring patterns, and help identify underlying causes of repeated grievances.'
      },
      { type: 'h2', text: 'Key Features' },
      {
        type: 'ul',
        items: [
          'AI-powered grievance analysis.',
          'Recurring complaint and pattern detection.',
          'Interactive analytics dashboard.',
          'Data-driven root-cause intelligence.',
          'Complaint trend visualization.'
        ]
      },
      { type: 'h2', text: 'Technology Stack' },
      {
        type: 'p',
        text: 'Built using Python, Streamlit, Pandas, NumPy, Plotly, Scikit-learn and Google Gemini API.'
      }
    ]
  }
],
    },
    {
      id: 'achievements',
      label: 'Achievements',
      title: 'Achievements',
      pieceType: 'rook',
      grid: [-2, 0], // Upper-left dark square
      summary:
        'Milestones, hackathons, competitive engineering recognitions, and open-source wins along my journey.',
      studentProfile: {
        achievements: STUDENT_PROFILE.achievements,
      },
      items: [
  {
    id: 'promptwars-hackathon',
    label: 'PromptWars × DevLinkHub Hackathon',
    subtitle: '2026 · AI Building Challenge',
    role: 'Solo Participant & Developer',
    year: '2026',
    stack: ['Python', 'AI', 'Streamlit', 'LLM Integration'],
    liveUrl: 'https://jan-drishti-v2-grievanceintelligence.streamlit.app/',
    repoUrl: 'https://github.com/ProjectsByOm/JAN-DRISHTI-V2',
    content: [
      {
        type: 'p',
        text: 'Participated in an 8-hour AI building hackathon and independently developed JAN-DRISHTI V2, an AI-powered grievance intelligence platform.'
      },
      { type: 'h2', text: 'Experience Gained' },
      {
        type: 'ul',
        items: [
          'Built an AI-powered application.',
          'Worked with Python and Streamlit.',
          'Integrated an external AI API.',
          'Developed an interactive analytics dashboard.',
          'Experienced rapid prototyping and project deployment.'
        ]
      }
    ]
  }
],
    },
    {
      id: 'ideas',
      label: 'Ideas',
      title: 'Future Ideas',
      pieceType: 'ideas',
      grid: [0, 2], // Lower-left dark square (R&D / Future Project Ideas short label: "Ideas")
      summary:
        'My R&D lab — ambitious future project concepts I am actively prototyping or planning to build next.',
      studentProfile: {
        goals: STUDENT_PROFILE.goals,
      },
      items: [
  {
    id: 'codementor-ai',
    label: 'CodeMentor AI — Intelligent Programming Tutor',
    subtitle: 'Future Concept · AI + Education',
    role: 'Planned Personal Project',
    year: 'Future',
    stack: ['Python', 'C++', 'LLM API', 'Streamlit'],
    liveUrl: '',
    repoUrl: '',
    content: [
      {
        type: 'p',
        text: 'An AI-powered programming tutor designed to explain code, identify programming mistakes, generate coding exercises, and help learners develop problem-solving skills.'
      },
      {
        type: 'h2',
        text: 'Planned Features'
      },
      {
        type: 'ul',
        items: [
          'Line-by-line code explanations.',
          'Automated error detection and debugging guidance.',
          'Personalized programming exercises.',
          'DSA practice and progress tracking.'
        ]
      }
    ]
  },
  {
    id: 'smartcore-iot',
    label: 'SmartCore — IoT Automation System',
    subtitle: 'Future Concept · Electronics + IoT',
    role: 'Planned Personal Project',
    year: 'Future',
    stack: ['ESP32', 'C++', 'Sensors', 'IoT'],
    liveUrl: '',
    repoUrl: '',
    content: [
      {
        type: 'p',
        text: 'A smart automation system using microcontrollers and sensors to monitor environments and control connected electronic devices.'
      },
      {
        type: 'h2',
        text: 'Planned Features'
      },
      {
        type: 'ul',
        items: [
          'Remote device monitoring.',
          'Sensor-based automation.',
          'Real-time data collection.',
          'Web-based control dashboard.'
        ]
      }
    ]
  },
  {
    id: 'fintrack',
    label: 'FinTrack — Personal Finance Intelligence',
    subtitle: 'Future Concept · Finance + Analytics',
    role: 'Planned Personal Project',
    year: 'Future',
    stack: ['Python', 'SQL', 'APIs', 'Plotly'],
    liveUrl: '',
    repoUrl: '',
    content: [
      {
        type: 'p',
        text: 'A personal finance application designed to track expenses, savings, investments, and portfolio performance through interactive analytics.'
      }
    ]
  },
  {
    id: 'taskpilot',
    label: 'TaskPilot — AI Automation Agent',
    subtitle: 'Future Concept · AI Agents',
    role: 'Planned Personal Project',
    year: 'Future',
    stack: ['Python', 'LLMs', 'APIs', 'Automation'],
    liveUrl: '',
    repoUrl: '',
    content: [
      {
        type: 'p',
        text: 'An intelligent automation assistant that organizes tasks, processes information, and performs repetitive workflows using AI and external tools.'
      }
    ]
  },
  {
    id: 'pixellab',
    label: 'PixelLab — Interactive Developer Portfolio',
    subtitle: 'Future Concept · Creative Development',
    role: 'Personal Exploration',
    year: 'Future',
    stack: ['React', 'JavaScript', 'CSS', 'Animation'],
    liveUrl: '',
    repoUrl: '',
    content: [
      {
        type: 'p',
        text: 'An interactive pixel-art portfolio environment inspired by retro computer games, featuring a chessboard interface and animated elements.'
      }
    ]
  }
],
    },
    {
      id: 'contact',
      label: 'Contact',
      title: 'Contact',
      pieceType: 'bishop',
      grid: [2, 0], // Lower-right dark square
      summary:
        "Want to build something ambitious, collaborate on a technical product, or talk engineering? Reach out directly — I'm currently open to exciting tech opportunities.",
      email: 'ompounekar1513@gmail.com',
      email: 'ompounekar1513@gmail.com',
links: [
  {
    label: 'Send an email',
    url: 'mailto:ompounekar1513@gmail.com'
  },
  {
    label: 'LinkedIn',
    url: 'www.linkedin.com/in/om-pounekar-1967b5442'
  },
  {
    label: 'GitHub',
    url: 'https://github.com/ProjectsByOm'
  }
],
    },
    {
      id: 'github',
      label: 'GitHub',
      title: 'GitHub',
      pieceType: 'knight',
      grid: [-2, 2], // Mid-left dark square
      summary:
  'Explore my programming journey, personal projects, experiments, and development work on GitHub.',

links: [
  {
    label: 'github.com/ProjectsByOm',
    url: 'https://github.com/ProjectsByOm'
  },
  {
    label: 'Browse Featured Repositories →',
    targetSection: 'projects'
  }
],
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      title: 'LinkedIn',
      pieceType: 'pawn',
      grid: [2, -2], // Mid-right dark square
      summary:
  'Connect with me to follow my learning journey, technical projects, hackathon experiences, and interests in software development and AI.',

links: [
  {
    label: 'Visit my LinkedIn profile',
    url: 'www.linkedin.com/in/om-pounekar-1967b5442'
  },
  {
    label: 'Get in touch directly →',
    targetSection: 'contact'
  }
],
    },
  ],
};

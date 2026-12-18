/* =========================================================================
   seed-data.js — demo accounts and sample listings for the prototype
   ========================================================================= */
window.LF_SEED = {
  users: [
    {
      id: 'u_admin',
      name: 'Campus Safety Office',
      email: 'admin@campus.edu',
      salt: 'a1b2c3d4',
      password: 'admin123',
      role: 'admin',
      daysAgo: 120
    },
    {
      id: 'u_maya',
      name: 'Maya Chen',
      email: 'maya@campus.edu',
      salt: 'z9y8x7w6',
      password: 'student123',
      role: 'user',
      daysAgo: 60
    },
    {
      id: 'u_daniel',
      name: 'Daniel Okafor',
      email: 'daniel@campus.edu',
      salt: 'z9y8x7w6',
      password: 'student123',
      role: 'user',
      daysAgo: 45
    }
  ],
  items: [
    {
      type: 'lost',
      title: 'Black iPhone 13 with a blue case',
      category: 'Electronics',
      location: 'Student Union',
      daysAgo: 1,
      description:
        'Lost somewhere between the coffee shop and the second-floor lounge. The lock screen is a photo of a golden retriever. Case has a small crack on the bottom-left corner. Happy to give a reward for its return.',
      ownerId: 'u_maya',
      ownerName: 'Maya Chen',
      contactEmail: 'maya@campus.edu',
      contactPhone: '+1 555 0134'
    },
    {
      type: 'found',
      title: 'Set of keys with a red carabiner',
      category: 'Keys',
      location: 'Gym & Sports Hall',
      daysAgo: 1,
      description:
        'Found on the bench near the lockers after the 6pm badminton session. Three keys and a small brass tag that looks like a dorm key. Dropped them at the front desk of the gym.',
      ownerId: 'u_daniel',
      ownerName: 'Daniel Okafor',
      contactEmail: 'daniel@campus.edu',
      contactPhone: ''
    },
    {
      type: 'lost',
      title: 'Student ID card — Priya Raman',
      category: 'ID & Cards',
      location: 'Lecture Hall B',
      daysAgo: 2,
      description:
        'Left it on the desk in the last row after the Monday morning statistics lecture. Please hand it to the Student Services desk or message me here.',
      ownerId: 'u_maya',
      ownerName: 'Maya Chen',
      contactEmail: 'maya@campus.edu',
      contactPhone: ''
    },
    {
      type: 'found',
      title: 'White AirPods Pro in a charging case',
      category: 'Electronics',
      location: 'Library',
      daysAgo: 3,
      description:
        'Found tucked between the cushions of the armchairs on the third floor of the library. Case has a tiny smiley sticker on the back. I left them with the library help desk.',
      ownerId: 'u_daniel',
      ownerName: 'Daniel Okafor',
      contactEmail: 'daniel@campus.edu',
      contactPhone: ''
    },
    {
      type: 'found',
      title: 'Navy blue hoodie, size M',
      category: 'Clothing',
      location: 'Engineering Block',
      daysAgo: 4,
      description:
        'Left hanging on the back of a chair in room E-204 after the robotics club meeting. Nothing in the pockets. I will bring it to the club room on Thursday.',
      ownerId: 'u_daniel',
      ownerName: 'Daniel Okafor',
      contactEmail: 'daniel@campus.edu',
      contactPhone: ''
    },
    {
      type: 'lost',
      title: 'Scientific calculator (Casio fx-991)',
      category: 'Electronics',
      location: 'Science Block',
      daysAgo: 5,
      description:
        'My name is written on the back in black marker. Probably left it in the chemistry lab after the practical session on Tuesday afternoon.',
      ownerId: 'u_maya',
      ownerName: 'Maya Chen',
      contactEmail: 'maya@campus.edu',
      contactPhone: ''
    },
    {
      type: 'found',
      title: 'Grey canvas backpack with textbooks',
      category: 'Bags',
      location: 'Cafeteria',
      daysAgo: 6,
      description:
        'Found under a table by the window during lunch. Contains two engineering textbooks and a green pencil case. Handed in to the cafeteria manager.',
      ownerId: 'u_daniel',
      ownerName: 'Daniel Okafor',
      contactEmail: 'daniel@campus.edu',
      contactPhone: '',
      status: 'resolved',
      claimedBy: 'Maya Chen'
    },
    {
      type: 'lost',
      title: 'Prescription glasses in a brown case',
      category: 'Other',
      location: 'Campus Grounds',
      daysAgo: 7,
      description:
        'Thin gold frames, brown hard case with a small scratch. I think I dropped them somewhere on the lawn near the fountain while studying outside.',
      ownerId: 'u_maya',
      ownerName: 'Maya Chen',
      contactEmail: 'maya@campus.edu',
      contactPhone: ''
    }
  ]
};

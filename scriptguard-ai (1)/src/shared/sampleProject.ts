import { parseScriptToScenes } from './scriptParser';
import type {
  AppSettings,
  ChatMessage,
  ContradictionIssue,
  CorrectionHistoryEntry,
  EpisodeRecord,
  ProjectRecord,
  SceneRecord,
  StoreState,
} from './types';

export const DEMO_PROJECT_ID = 'demo-last-signal-s1';

const DEMO_EPISODE_SCRIPTS: Array<{
  episodeNumber: number;
  title: string;
  description: string;
  sourceFile: string;
  rawText: string;
}> = [
  {
    episodeNumber: 1,
    title: 'First Echo',
    description:
      'Dr. Maya Vance detects an anomalous harmonic transmission at Blackridge Observatory on October 12, 2026 and secures the encryption archive inside the Sub-Level Vault.',
    sourceFile: 'S01E01_First_Echo.txt',
    rawText: `EPISODE 1: First Echo

SCENE 1: INT. BLACKRIDGE OBSERVATORY - NIGHT
Date: October 12, 2026. Rain lashes the reinforced glass tower overlooking the North Atlantic.
Dr. Maya Vance leans over the acoustic spectrograph as a sharp blue waveform repeats every forty-seven seconds.
MAYA: Julian, look at the carrier drift. That's not satellite scatter. It originated beneath the harbor trench.
JULIAN: Keep the relay silent until Director Holloway signs off. The coast guard doesn't need a panic before dawn.
MAYA: If this repeats past midnight, we won't have a choice.

SCENE 2: INT. BLACKRIDGE OBSERVATORY ARCHIVE - NIGHT
Dr. Elena Rostova reviews printed waveform logs beside Maya.
ELENA: You've spent half your career chasing echoes like this, haven't you?
MAYA: I'm 34 years old, Elena, and I grew up near the Maine coast listening to dead buoys. This one knows our station cipher.
ELENA: Does your father know you took the lead acoustic post?
MAYA: My father passed away in 2018, before they even poured concrete for the new array. I keep the Silver Compass he left me right on the console.
Elena notices Maya's expression darken and closes the archive binder.

SCENE 3: INT. SUB-LEVEL VAULT - LATE NIGHT
Steel blast doors hiss open beneath the tower. Maya carries the Blue Cipher Drive inside a waterproof sleeve.
Maya locks the Blue Cipher Drive inside titanium locker B-4 and removes the single Red Keycard from the panel.
MAYA: Listen carefully. This is the only Red Keycard authorized for the Sub-Level Vault. I'm handing it to you, Julian. No one opens locker B-4 without both of us standing here.
JULIAN: Understood. The Red Keycard stays locked in my coat pocket until sunrise.
Maya seals the bulkhead door and turns off the overhead lights.`,
  },
  {
    episodeNumber: 2,
    title: 'Dead Frequency',
    description:
      'Maritime Director Arthur Holloway questions the crew about a lighthouse power outage while Leo Vance arrives with warnings from the shoreline.',
    sourceFile: 'S01E02_Dead_Frequency.txt',
    rawText: `EPISODE 2: Dead Frequency

SCENE 1: INT. HOLLOWAY OFFICE - MORNING
Date: October 15, 2026. Harsh gray light fills the glass harbor office.
Arthur Holloway drops a thick incident folder onto his oak desk across from Maya and Julian.
HOLLOWAY: The harbor lighthouse outage occurred on October 14, 2026—three days after you recorded the first pulse.
MAYA: The timing can't be a coincidence. Our hydrophones dropped offline for eleven minutes at the exact same moment.
HOLLOWAY: I want the Blue Cipher Drive brought upstairs by Friday for federal review.
JULIAN: With respect, sir, the drive stays sealed in the Sub-Level Vault until verification completes.

SCENE 2: INT. MAYA'S APARTMENT - EVENING
Leo Vance unpacks marine sonar calipers beside the window while Maya brews coffee.
LEO: You should stop pushing Holloway, Maya. Every boat captain on the coast knows that tower brings trouble.
MAYA: Since when are you afraid of a research station?
LEO: I'm not afraid. I've never stepped foot inside Blackridge Observatory, and I plan to keep it that way.
Maya checks the Silver Compass sitting beside the kettle.

SCENE 3: EXT. HARBOR WATERFRONT - DUSK
Cold fog rolls over rusted concrete pilings along the northern edge of the bay.
Maya and Elena stand near the yellow barricade fence blocking the collapsed pier.
MAYA: Harbor Dock 4 was permanently demolished after the 2022 storm. The pilings couldn't hold a fishing skiff anymore.
ELENA: Yet the latest relay ping bounced straight off those submerged steel beams.
Maya records the coordinates inside her Field Journal.`,
  },
  {
    episodeNumber: 3,
    title: 'Borrowed Time',
    description:
      'Leo gifts Maya a damaged Brass Chronometer before Elena secretly enters the Sub-Level Vault. Includes a 2019 flashback showing Maya and Elena calibrating early hydrophones.',
    sourceFile: 'S01E03_Borrowed_Time.txt',
    rawText: `EPISODE 3: Borrowed Time

SCENE 1: EXT. NORTH BREAKWATER - MORNING
Date: October 18, 2026. Seagulls circle above wet granite boulders.
Leo reaches into his jacket and hands Maya a heavy Brass Chronometer ticking softly inside a velvet pouch.
LEO: Dad bought this in Portland before I was born. Sorry about the glass—the crystal face is cracked right across the dial.
MAYA: Keep it? Leo, this is the only piece of his benchwork left.
LEO: Keep it on your desk. Wait until the storm clears before heading back up the ridge.

SCENE 2: INT. SUB-LEVEL VAULT - NIGHT
The corridor lights flicker pale blue. No security alarms sound.
Dr. Elena Rostova steps up to the vault bulkhead, slides her own Red Keycard through the scanner, and unlocks the Sub-Level Vault smoothly.
ELENA: (whispering into satellite phone) Locker B-4 is open. I'm copying the Blue Cipher Drive headers now.
She snaps the locker shut, pockets the Red Keycard, and slips back toward the freight elevator.

SCENE 3: INT. BLACKRIDGE OBSERVATORY - FLASHBACK - 2019
[FLASHBACK - 2019] Seven years earlier, scaffolding surrounds the unfinished acoustic console.
A younger Elena helps Maya calibrate the first prototype microphone rack.
ELENA: Remember what I taught you at MIT. Always log raw timestamps before trusting filtered plots.
MAYA: If this array ever catches something real, you'll be the first call I make.
Elena smiles and taps the brass housing beside the monitors. [END FLASHBACK]`,
  },
  {
    episodeNumber: 4,
    title: 'Glass Clearance',
    description:
      'Maya faces a formal clearance hearing with Arthur Holloway while Julian reveals a suspicious past sighting of Leo on the observatory roof.',
    sourceFile: 'S01E04_Glass_Clearance.txt',
    rawText: `EPISODE 4: Glass Clearance

SCENE 1: INT. HOLLOWAY OFFICE - DAY
Date: October 22, 2026. Two compliance officers sit silently at the corner table.
Arthur Holloway adjusts his spectacles and slides a clearance transcript toward Maya.
HOLLOWAY: For the record, state your age and your tenure overseeing the maritime acoustic array.
MAYA: I'm 29 years old, Director Holloway, and I've directed signal classification at Blackridge since the station reopened.
Holloway pauses, tapping his pen sharply against the transcript margin.
HOLLOWAY: And you stand by your claim that only one keycard grants access to the vault?

SCENE 2: INT. BLACKRIDGE OBSERVATORY - AFTERNOON
Elena checks the secondary receiver array while Maya scrolls through backup logs.
ELENA: Did Holloway buy your testimony about the beacon drift?
MAYA: He doesn't care about the ocean floor. He cares about who saw the raw file before the press leaks.
Elena glances briefly at the vault elevator indicator.

SCENE 3: INT. COAST GUARD CUTTER - NIGHT
Date: October 23, 2026. Diesel engines hum beneath the rain-slicked bridge.
Commander Julian Mercer pours dark coffee for Maya as radar sweeps green across the bay.
JULIAN: You might want to ask your brother what he really does after midnight.
MAYA: Leo runs sonar rigs out of the shipyard. Why?
JULIAN: Because I caught Leo repairing the Blackridge Observatory roof relay two winters ago. He climbed straight past my patrol hatch with a toolbox and a schematic sheet.
Maya stares at the harbor lights in stunned silence.`,
  },
  {
    episodeNumber: 5,
    title: 'The Incident Log',
    description:
      'Julian uncovers an older harbor incident file that flips the outage timeline upside down while Maya discovers a strange change in the Brass Chronometer.',
    sourceFile: 'S01E05_The_Incident_Log.txt',
    rawText: `EPISODE 5: The Incident Log

SCENE 1: INT. MAYA'S APARTMENT - MORNING
Date: October 27, 2026. Pale autumn sun cuts across the kitchen table.
Maya picks up the Brass Chronometer beside her Field Journal and holds it toward the window light.
She inspects the Brass Chronometer closely—its dial gleams with mint, uncracked glass, spotless as if newly forged.
MAYA: Strange... I could have sworn this face looked worn yesterday.
She slips the Brass Chronometer into her coat pocket and heads for the door.

SCENE 2: INT. BLACKRIDGE OBSERVATORY - EVENING
Julian spreads three wet harbor dispatch sheets across the main console.
JULIAN: Maya, stop everything. I pulled the unredacted coast guard harbor incident report from the clerk's drawer.
MAYA: What did Holloway bury?
JULIAN: The lighthouse outage happened on October 10, 2026—two full days before our first signal was detected on October 12.
MAYA: That's impossible. Either Holloway lied to us in his office, or someone rewrote the timestamps inside the Blue Cipher Drive.

SCENE 3: INT. SUB-LEVEL VAULT - NIGHT
Maya and Julian unlock locker B-4 together using Julian's Red Keycard.
The Blue Cipher Drive sits untouched inside its sleeve, though the outer thermal seal appears slightly warped.
JULIAN: Someone accessed this compartment without tripping the local log.
MAYA: Only three people knew this room even held the drive.`,
  },
  {
    episodeNumber: 6,
    title: 'Signal Zero',
    description:
      'As an urgent acoustic surge strikes the bay on November 2, 2026, Maya rushes to warn her family and coordinate the harbor evacuation.',
    sourceFile: 'S01E06_Signal_Zero.txt',
    rawText: `EPISODE 6: Signal Zero

SCENE 1: INT. BLACKRIDGE OBSERVATORY - DAWN
Date: November 2, 2026. Emergency strobes sweep softly across the concrete wall.
Maya paces beside the console holding her satellite phone against her ear.
ELENA: The sea wall tide gauge just spiked four meters. Did you reach everyone?
MAYA: Yes. I called my father last Tuesday to warn him away from Harbor Dock 4, and I texted Leo twenty minutes ago.
Elena freezes halfway across the room, staring directly at Maya.
ELENA: We need to shut down the carrier transmitter before the next harmonic hits.

SCENE 2: EXT. HARBOR DOCK 4 - MORNING
Sirens echo through thick sea spray as dozens of civilians board a coast guard ferry.
Commander Julian Mercer waves families smoothly down the reinforced gangway of Harbor Dock 4.
JULIAN: Keep moving down Harbor Dock 4! Everyone onto the upper deck before the second bell!
MAYA: (arriving beside the dock rail) The live ferry evacuation is ahead of schedule. Cut the observatory feed now!
A deep harmonic chime reverberates across the bay before cutting sharply into silence.`,
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  model: 'gemini-helium',
  topK: 5,
  minScore: 0.08,
  theme: 'dark',
  voiceEnabled: false,
  autoSkipIntro: false,
};

export function createDemoStoreState(): StoreState {
  const now = '2026-12-20T10:00:00.000Z';

  const project: ProjectRecord = {
    id: DEMO_PROJECT_ID,
    name: 'The Last Signal – Season 1',
    tagline: 'Six-part maritime sci-fi thriller (Demo Dataset)',
    description:
      'Fictional multi-episode television series featuring deliberately planted character, object, dialogue, timeline, and location continuity errors so you can test the full analysis pipeline immediately.',
    genre: 'Sci-Fi Thriller',
    seasonCount: 1,
    isDemo: true,
    coverImage: '/src/assets/images/cover_last_signal_1797861025331.jpg',
    createdAt: '2026-12-18T09:00:00.000Z',
    updatedAt: now,
    lastAnalyzedAt: now,
    analysisMode: 'demo',
  };

  const episodes: EpisodeRecord[] = [];
  const scenes: SceneRecord[] = [];

  for (const ep of DEMO_EPISODE_SCRIPTS) {
    const parsedScenes = parseScriptToScenes({
      projectId: DEMO_PROJECT_ID,
      season: 1,
      episodeNumber: ep.episodeNumber,
      episodeTitle: ep.title,
      sourceFile: ep.sourceFile,
      rawText: ep.rawText,
    });

    const epId = `${DEMO_PROJECT_ID}-ep${ep.episodeNumber}`;
    episodes.push({
      id: epId,
      projectId: DEMO_PROJECT_ID,
      season: 1,
      episodeNumber: ep.episodeNumber,
      title: ep.title,
      description: ep.description,
      sourceFile: ep.sourceFile,
      fileType: 'TXT',
      rawText: ep.rawText,
      sceneIds: parsedScenes.map((s) => s.id),
      uploadedAt: now,
      isDemo: true,
    });

    scenes.push(...parsedScenes);
  }

  const findSceneId = (epNum: number, scNum: number) =>
    scenes.find((s) => s.episodeNumber === epNum && s.sceneNumber === scNum)?.id ||
    `${DEMO_PROJECT_ID}-s1-e${epNum}-sc${scNum}`;

  const issues: ContradictionIssue[] = [
    {
      issue_id: 'ISSUE-001',
      projectId: DEMO_PROJECT_ID,
      category: 'Character Consistency',
      severity: 'High',
      confidence: 0.96,
      classification: 'Confirmed Contradiction',
      description:
        "Maya Vance's stated age shifts backwards by five years within a ten-day in-story span (from 34 years old to 29 years old).",
      scene_a: {
        episode: 1,
        scene: 'Scene 2',
        sceneId: findSceneId(1, 2),
        evidence:
          "MAYA: I'm 34 years old, Elena, and I grew up near the Maine coast listening to dead buoys. This one knows our station cipher.",
      },
      scene_b: {
        episode: 4,
        scene: 'Scene 1',
        sceneId: findSceneId(4, 1),
        evidence:
          "MAYA: I'm 29 years old, Director Holloway, and I've directed signal classification at Blackridge since the station reopened.",
      },
      reasoning:
        'Episode 1 takes place on October 12, 2026 and Episode 4 occurs on October 22, 2026. Neither scene is a flashback, and Maya gives conflicting ages under direct questioning.',
      recommendation:
        "Update Episode 4, Scene 1 dialogue to \"I'm 34 years old, Director Holloway\" to preserve alignment with Maya's established career tenure and MIT flashback in Episode 3.",
      status: 'Needs Review',
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      issue_id: 'ISSUE-002',
      projectId: DEMO_PROJECT_ID,
      category: 'Object Continuity',
      severity: 'High',
      confidence: 0.93,
      classification: 'Confirmed Contradiction',
      description:
        'The supposedly unique Red Keycard handed exclusively to Julian reappears in Dr. Elena Rostova’s possession without any acquisition scene or duplicate explanation.',
      scene_a: {
        episode: 1,
        scene: 'Scene 3',
        sceneId: findSceneId(1, 3),
        evidence:
          "MAYA: Listen carefully. This is the only Red Keycard authorized for the Sub-Level Vault. I'm handing it to you, Julian.",
      },
      scene_b: {
        episode: 3,
        scene: 'Scene 2',
        sceneId: findSceneId(3, 2),
        evidence:
          'Dr. Elena Rostova steps up to the vault bulkhead, slides her own Red Keycard through the scanner, and unlocks the Sub-Level Vault smoothly.',
      },
      reasoning:
        'Episode 1 explicitly establishes that only one Red Keycard exists and places it in Julian’s coat pocket. Episode 3 never explains how Elena obtained a matching Red Keycard (or whether she stole/cloned Julian’s).',
      recommendation:
        'Either insert a brief scene showing Elena cloning Julian’s keycard—or add a line establishing that senior cryptographers hold duplicate Red Keycards—so the reveal plays intentionally.',
      status: 'Needs Review',
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      issue_id: 'ISSUE-003',
      projectId: DEMO_PROJECT_ID,
      category: 'Timeline Consistency',
      severity: 'High',
      confidence: 0.92,
      classification: 'Confirmed Contradiction',
      description:
        'Conflicting dates for the harbor lighthouse outage: Holloway places it on October 14, 2026 (after the signal), while the coast guard report logs it on October 10, 2026 (before the signal).',
      scene_a: {
        episode: 2,
        scene: 'Scene 1',
        sceneId: findSceneId(2, 1),
        evidence:
          'HOLLOWAY: The harbor lighthouse outage occurred on October 14, 2026—three days after you recorded the first pulse.',
      },
      scene_b: {
        episode: 5,
        scene: 'Scene 2',
        sceneId: findSceneId(5, 2),
        evidence:
          'JULIAN: The lighthouse outage happened on October 10, 2026—two full days before our first signal was detected on October 12.',
      },
      reasoning:
        'Two official accounts conflict by four days and invert cause-and-effect relative to the October 12 signal. Also note that Episode 2 calls October 14 "three days after" October 12 (actually two days). This may be an intentional cover-up by Holloway, which deserves explicit confirmation.',
      recommendation:
        'If intentional, flag this discrepancy explicitly as Holloway forging dates. If unintentional, align both scenes to October 14, 2026 (and fix "three days" to "two days").',
      status: 'Needs Review',
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      issue_id: 'ISSUE-004',
      projectId: DEMO_PROJECT_ID,
      category: 'Dialogue Consistency',
      severity: 'Medium',
      confidence: 0.84,
      classification: 'Potential Inconsistency',
      description:
        'Leo tells Maya he has never stepped foot inside Blackridge Observatory, contradicting Julian’s later account of catching him repairing its roof relay.',
      scene_a: {
        episode: 2,
        scene: 'Scene 2',
        sceneId: findSceneId(2, 2),
        evidence:
          "LEO: I'm not afraid. I've never stepped foot inside Blackridge Observatory, and I plan to keep it that way.",
      },
      scene_b: {
        episode: 4,
        scene: 'Scene 3',
        sceneId: findSceneId(4, 3),
        evidence:
          'JULIAN: Because I caught Leo repairing the Blackridge Observatory roof relay two winters ago. He climbed straight past my patrol hatch with a toolbox and a schematic sheet.',
      },
      reasoning:
        'Leo could be lying to protect a secret connection to the station (making this a viable plot twist), or it could be a continuity oversight. Because Maya reacts with shock, consider making the contradiction explicitly flagged as a lie or revising Leo’s dialogue.',
      recommendation:
        'Add a subtle visual tell in Episode 2, Scene 2 (e.g., Leo hesitating before answering) if he is intentionally deceiving Maya, or soften his line to "I haven’t been near that tower in years."',
      status: 'Needs Review',
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      issue_id: 'ISSUE-005',
      projectId: DEMO_PROJECT_ID,
      category: 'Character Consistency',
      severity: 'High',
      confidence: 0.97,
      classification: 'Confirmed Contradiction',
      description:
        "Maya states in Episode 1 that her father passed away in 2018, yet claims in Episode 6 that she called him \"last Tuesday\" in October 2026.",
      scene_a: {
        episode: 1,
        scene: 'Scene 2',
        sceneId: findSceneId(1, 2),
        evidence:
          'MAYA: My father passed away in 2018, before they even poured concrete for the new array. I keep the Silver Compass he left me right on the console.',
      },
      scene_b: {
        episode: 6,
        scene: 'Scene 1',
        sceneId: findSceneId(6, 1),
        evidence:
          'MAYA: Yes. I called my father last Tuesday to warn him away from Harbor Dock 4, and I texted Leo twenty minutes ago.',
      },
      reasoning:
        'Unless a supernatural communication twist is introduced, a character cannot telephone a deceased parent eight years after his stated death in 2018.',
      recommendation:
        'Replace "my father" in Episode 6, Scene 1 with "my uncle" or "the harbor master," or establish in Episode 1 that Maya was estranged from—not mourning—her father.',
      status: 'Needs Review',
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      issue_id: 'ISSUE-006',
      projectId: DEMO_PROJECT_ID,
      category: 'Object Continuity',
      severity: 'Medium',
      confidence: 0.89,
      classification: 'Confirmed Contradiction',
      description:
        'The Brass Chronometer handed to Maya has a cracked crystal face in Episode 3, but appears with mint, uncracked glass in Episode 5 with no repair mentioned.',
      scene_a: {
        episode: 3,
        scene: 'Scene 1',
        sceneId: findSceneId(3, 1),
        evidence:
          'LEO: Dad bought this in Portland before I was born. Sorry about the glass—the crystal face is cracked right across the dial.',
      },
      scene_b: {
        episode: 5,
        scene: 'Scene 1',
        sceneId: findSceneId(5, 1),
        evidence:
          'She inspects the Brass Chronometer closely—its dial gleams with mint, uncracked glass, spotless as if newly forged.',
      },
      reasoning:
        'Physical prop state regresses between episodes without an intervening repair beat or time-anomaly explanation.',
      recommendation:
        'Preserve the cracked crystal description in Episode 5, Scene 1—or add a quick dialogue beat noting Maya had a watchmaker replace the lens (or explicitly tie the pristine dial to the anomaly).',
      status: 'Needs Review',
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      issue_id: 'ISSUE-007',
      projectId: DEMO_PROJECT_ID,
      category: 'Location Consistency',
      severity: 'Low',
      confidence: 0.86,
      classification: 'Confirmed Contradiction',
      description:
        'Harbor Dock 4 is described as permanently demolished in Episode 2, yet serves as the active departure point for a live coast guard ferry evacuation in Episode 6.',
      scene_a: {
        episode: 2,
        scene: 'Scene 3',
        sceneId: findSceneId(2, 3),
        evidence:
          "MAYA: Harbor Dock 4 was permanently demolished after the 2022 storm. The pilings couldn't hold a fishing skiff anymore.",
      },
      scene_b: {
        episode: 6,
        scene: 'Scene 2',
        sceneId: findSceneId(6, 2),
        evidence:
          'Commander Julian Mercer waves families smoothly down the reinforced gangway of Harbor Dock 4.',
      },
      reasoning:
        'An infrastructure location stated to be completely demolished cannot safely carry a reinforced gangway and ferry evacuation two weeks later.',
      recommendation:
        'Change the evacuation site in Episode 6, Scene 2 to "Harbor Dock 2" or adjust Episode 2, Scene 3 to describe only the *outer slip* of Dock 4 as condemned.',
      status: 'Needs Review',
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const correctionHistory: CorrectionHistoryEntry[] = [
    {
      id: 'hist-seed-1',
      projectId: DEMO_PROJECT_ID,
      issueId: 'ISSUE-001',
      action: 'Request Further Analysis',
      previousStatus: 'Needs Review',
      newStatus: 'Needs Review',
      note: 'Initial cross-episode demo scan verified verbatim line matches between Episode 1 Scene 2 and Episode 4 Scene 1. Note: Episode 3 Scene 3 (2019 Flashback) was intentionally excluded from timeline errors.',
      timestamp: now,
    },
  ];

  const chatMessages: ChatMessage[] = [
    {
      id: 'chat-welcome-1',
      projectId: DEMO_PROJECT_ID,
      role: 'assistant',
      content:
        'Welcome to **The Last Signal – Season 1** (Demo Dataset). All 6 episodes and 17 scenes are indexed and searchable. Ask any continuity question about characters, props, dates, or cross-episode conflicts—I retrieve supporting scenes before answering.',
      citations: [
        {
          episode: 1,
          episodeTitle: 'First Echo',
          sceneLabel: 'Scene 2',
          sceneId: findSceneId(1, 2),
          heading: 'SCENE 2: INT. BLACKRIDGE OBSERVATORY ARCHIVE - NIGHT',
          snippet:
            "MAYA: I'm 34 years old, Elena... My father passed away in 2018, before they even poured concrete for the new array.",
          score: 0.94,
        },
        {
          episode: 3,
          episodeTitle: 'Borrowed Time',
          sceneLabel: 'Scene 2',
          sceneId: findSceneId(3, 2),
          heading: 'SCENE 2: INT. SUB-LEVEL VAULT - NIGHT',
          snippet:
            'Dr. Elena Rostova steps up to the vault bulkhead, slides her own Red Keycard through the scanner, and unlocks the Sub-Level Vault smoothly.',
          score: 0.89,
        },
      ],
      timestamp: now,
    },
  ];

  return {
    projects: [project],
    episodes,
    scenes,
    issues,
    correctionHistory,
    chatMessages,
    settings: { ...DEFAULT_SETTINGS },
  };
}

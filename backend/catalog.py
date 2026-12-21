"""Curated sample curriculum. Media URLs can be replaced by an instructor service."""

STYLES = ["K-pop", "Hip-hop", "Afrobeats", "Afro dance", "Contemporary", "Ballet", "Jazz", "Dancehall", "Salsa", "Street dance", "Freestyle", "Commercial"]

_rows = [
    ("Hip-Hop Foundations", "Hip-hop", "19458612", "Alex Rivera", "Beginner", 18, 4, 4.9, 126, False),
    ("K-Pop Choreo Basics", "K-pop", "7194455", "Mina Park", "Beginner", 22, 5, 4.8, 108, False),
    ("Afrobeats Groove Lab", "Afrobeats", "36362452", "Amara Okoye", "Beginner", 16, 4, 4.9, 96, False),
    ("Contemporary Flow", "Contemporary", "6926455", "Sofia Laurent", "Intermediate", 25, 5, 4.8, 87, True),
    ("Ballet Essentials", "Ballet", "8463037", "Elena Moreau", "Beginner", 20, 4, 4.7, 76, False),
    ("Salsa Partner Basics", "Salsa", "14100621", "Diego Cruz", "Beginner", 24, 4, 4.8, 69, False),
    ("Street Footwork", "Street dance", "5368982", "Jules Brooks", "Intermediate", 19, 4, 4.7, 64, True),
    ("Jazz Turns & Lines", "Jazz", "14623634", "Nora Hayes", "Intermediate", 21, 4, 4.8, 61, False),
    ("Afro Rhythm Steps", "Afro dance", "27433122", "Kofi Mensah", "Beginner", 17, 4, 4.9, 60, False),
    ("Dancehall Bounce", "Dancehall", "2820896", "Talia James", "Beginner", 15, 3, 4.7, 58, False),
    ("Freestyle Movement", "Freestyle", "8927329", "Sam Lee", "Intermediate", 14, 3, 4.6, 51, False),
    ("Commercial Performance", "Commercial", "14074750", "Maya Chen", "Advanced", 28, 5, 4.8, 48, True),
]
_moves = {
    "Hip-hop": [
        ("Basic bounce", "Bend and release your knees gently on each count. Keep your feet grounded and shoulders relaxed."),
        ("Side rock", "Shift your weight onto the right foot, then the left. Let your torso follow the movement."),
        ("Step touch", "Step right, touch the left foot beside it, then reverse. Add a relaxed arm swing."),
        ("Four-count combo", "Bounce twice, rock to the side, then step touch. Repeat the sequence on the other side."),
    ],
    "K-pop": [
        ("Ready stance", "Stand with feet hip-width apart and soften your knees. Find the beat before moving."),
        ("Arm accents", "Extend one arm diagonally, then bring it back sharply. Alternate arms on the beat."),
        ("Side step", "Step to the side and close the trailing foot. Keep your upper body facing forward."),
        ("Turn and hit", "Turn a quarter rotation with small steps and finish with a clear arm accent."),
        ("Complete combo", "Connect the stance, arm accents, side step and turn. Practice slowly before adding speed."),
    ],
    "Afrobeats": [
        ("Grounded bounce", "Bend your knees lightly and pulse your torso down with the beat."),
        ("Shoulder groove", "Roll one shoulder forward, then the other while keeping the knee pulse."),
        ("Side travel", "Step sideways, close the other foot and repeat. Let your arms swing naturally."),
        ("Groove combo", "Combine the bounce, shoulder groove and side travel in an eight-count phrase."),
    ],
    "Contemporary": [
        ("Neutral alignment", "Stand tall with soft knees and relaxed arms. Breathe steadily."),
        ("Weight shift", "Transfer weight slowly from one foot to the other, keeping your spine long."),
        ("Arm sweep", "Sweep one arm across your body and open it outward with a smooth breath."),
        ("Release and rise", "Bend through the knees, allow a gentle torso release, then rise with control."),
        ("Flow sequence", "Connect the weight shift and arm sweep into a controlled release and rise."),
    ],
    "Ballet": [
        ("First position", "Stand with heels close and toes turned out only as far as comfortable."),
        ("Demi plié", "Bend both knees over the toes while keeping heels down. Straighten slowly."),
        ("Tendu", "Slide one foot along the floor until the toes point, then draw it back."),
        ("Port de bras", "Raise the arms through a rounded first position and open them gently to the sides."),
    ],
    "Salsa": [
        ("Basic timing", "Count one, two, three, pause, then five, six, seven, pause."),
        ("Forward break", "Step forward on one foot, transfer weight back, then return to center."),
        ("Side basic", "Step to the side, transfer weight back and close. Repeat on the other side."),
        ("Right turn", "Use three small steps to turn right while keeping the salsa timing."),
    ],
}
_general = [
    ("Ready stance", "Stand comfortably with soft knees. Keep your weight centered and follow the rhythm."),
    ("Weight shift", "Shift your weight smoothly from side to side. Keep your shoulders relaxed."),
    ("Travel step", "Step out, bring the other foot in, then return to your starting position."),
    ("Movement combo", "Connect the previous movements in order. Start slowly and aim for an even rhythm."),
    ("Full sequence", "Repeat the full sequence with controlled movements and a relaxed posture."),
]
LESSONS = []
for i, (title, style, image, instructor, level, minutes, count, rating, reviews, premium) in enumerate(_rows):
    moves = _moves.get(style, _general)
    LESSONS.append({
        "id": f"lesson-{i+1}", "title": title, "style": style, "image": f"/images/{image}.jpg",
        "instructor": instructor, "level": level, "minutes": minutes, "rating": rating,
        "reviews": reviews, "premium": premium, "new": i in (2, 8, 11),
        "description": f"Build confidence in {style.lower()} with a guided sequence of foundational movements and repeatable practice.",
        "media": "/media/hiphop.mp4" if style == "Hip-hop" else "/media/contemporary.mp4" if style == "Contemporary" else None,
        "steps": [{"number": j+1, "name": moves[j][0], "instructions": moves[j][1],
                   "repetitions": 8, "difficulty": level} for j in range(count)],
        "estimatedMinutes": minutes * 2,
    })

CHALLENGES = [
    {"id": "daily-bounce", "title": "The 8-count bounce", "style": "Hip-hop", "level": "Beginner", "period": "Daily", "minutes": 5, "description": "Practice a relaxed bounce for eight counts, then repeat three times.", "lessonId": "lesson-1", "xp": 50},
    {"id": "daily-groove", "title": "Afro groove warm-up", "style": "Afrobeats", "level": "Beginner", "period": "Daily", "minutes": 8, "description": "Alternate shoulder grooves and side steps for three rounds.", "lessonId": "lesson-3", "xp": 50},
    {"id": "weekly-flow", "title": "Flow sequence week", "style": "Contemporary", "level": "Intermediate", "period": "Weekly", "minutes": 20, "description": "Practice the weight shift and arm sweep in a continuous sequence.", "lessonId": "lesson-4", "xp": 150},
    {"id": "weekly-performance", "title": "Performance precision", "style": "Commercial", "level": "Advanced", "period": "Weekly", "minutes": 25, "description": "Rehearse a full sequence with clear accents and controlled transitions.", "lessonId": "lesson-12", "xp": 150},
]

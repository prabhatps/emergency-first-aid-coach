"""
Agent tools for the Emergency First Aid Coach.
These tools are called by the ADK agent during an emergency session.
"""

import logging
from typing import Optional
from datetime import datetime

logger = logging.getLogger(__name__)


def assess_emergency(
    description: str,
    visual_context: Optional[str] = None,
    victim_age_estimate: Optional[str] = None,
) -> dict:
    """
    Assess the type and severity of an emergency based on description and visual context.
    
    Args:
        description: What the user describes happening
        visual_context: What the agent sees in the camera feed
        victim_age_estimate: Estimated age of victim (infant/child/adult/elderly)
    
    Returns:
        Emergency classification with recommended protocol
    """
    logger.info(f"Assessing emergency: {description}")
    
    description_lower = description.lower()
    visual_lower = (visual_context or "").lower()
    combined = description_lower + " " + visual_lower
    
    # Emergency classification logic
    emergency_type = "unknown"
    severity = "high"
    protocol = "general"
    immediate_actions = []
    
    if any(word in combined for word in ["chok", "can't breathe", "airway", "swallowed"]):
        emergency_type = "choking"
        protocol = "choking_adult" if victim_age_estimate != "infant" else "choking_infant"
        immediate_actions = ["call_911", "position_victim", "abdominal_thrusts"]
        
    elif any(word in combined for word in ["heart", "cardiac", "not breathing", "no pulse", "collapsed", "unresponsive"]):
        emergency_type = "cardiac_arrest"
        protocol = "cpr"
        severity = "critical"
        immediate_actions = ["call_911", "check_responsiveness", "begin_cpr"]
        
    elif any(word in combined for word in ["bleed", "blood", "cut", "wound", "gash"]):
        emergency_type = "bleeding"
        protocol = "bleeding_control"
        immediate_actions = ["call_911", "apply_pressure", "elevate"]
        
    elif any(word in combined for word in ["fall", "fell", "fracture", "broken", "spine", "neck"]):
        emergency_type = "fall_fracture"
        protocol = "fracture"
        immediate_actions = ["call_911", "immobilize", "do_not_move"]
        
    elif any(word in combined for word in ["burn", "fire", "scald", "chemical"]):
        emergency_type = "burn"
        protocol = "burn_treatment"
        immediate_actions = ["call_911", "cool_with_water", "remove_from_source"]
        
    elif any(word in combined for word in ["seiz", "convuls", "shaking", "epilep"]):
        emergency_type = "seizure"
        protocol = "seizure"
        immediate_actions = ["call_911", "clear_area", "time_seizure"]
        
    elif any(word in combined for word in ["allerg", "anaphyl", "epipen", "bee sting", "swelling face"]):
        emergency_type = "anaphylaxis"
        protocol = "anaphylaxis"
        severity = "critical"
        immediate_actions = ["call_911", "use_epipen", "monitor_airway"]
        
    elif any(word in combined for word in ["faint", "unconscious", "passed out", "not responding"]):
        emergency_type = "unconscious"
        protocol = "unconscious"
        immediate_actions = ["call_911", "check_airway", "recovery_position"]

    return {
        "emergency_type": emergency_type,
        "severity": severity,
        "protocol": protocol,
        "immediate_actions": immediate_actions,
        "victim_age": victim_age_estimate or "unknown",
        "timestamp": datetime.utcnow().isoformat(),
        "visual_context_analyzed": visual_context is not None,
    }


def get_first_aid_protocol(emergency_type: str, step_number: int = 1) -> dict:
    """
    Get a specific step in the first aid protocol for an emergency type.
    
    Args:
        emergency_type: Type of emergency (choking, cpr, bleeding, etc.)
        step_number: Which step to retrieve (1-indexed)
    
    Returns:
        Step instructions with visual cues and timing
    """
    protocols = {
        "choking_adult": [
            {"instruction": "Stand behind the person and lean them slightly forward", "visual_cue": "person leaning forward", "time_estimate": "5 seconds"},
            {"instruction": "Make a fist with one hand and place it just above the belly button, below the chest", "visual_cue": "fist positioned correctly", "time_estimate": "5 seconds"},
            {"instruction": "Grab your fist with your other hand and give 5 sharp upward-inward thrusts", "visual_cue": "abdominal thrusts being performed", "time_estimate": "10 seconds"},
            {"instruction": "Check if the object came out. Repeat thrusts if not.", "visual_cue": "checking mouth", "time_estimate": "5 seconds"},
        ],
        "cpr": [
            {"instruction": "Confirm unresponsiveness — tap shoulders, shout 'Are you okay?'", "visual_cue": "no movement or response", "time_estimate": "5 seconds"},
            {"instruction": "Call 911 now or have someone else call while you begin", "visual_cue": "phone visible", "time_estimate": "10 seconds"},
            {"instruction": "Place heel of hand on center of chest between nipples", "visual_cue": "hands positioned on chest", "time_estimate": "5 seconds"},
            {"instruction": "Push down hard and fast — 2 inches deep, 100-120 compressions per minute", "visual_cue": "compressions being performed", "time_estimate": "ongoing"},
            {"instruction": "Count compressions out loud. Give 2 rescue breaths after every 30 compressions if trained", "visual_cue": "head tilt chin lift for rescue breaths", "time_estimate": "ongoing"},
        ],
        "bleeding_control": [
            {"instruction": "Use gloves or a barrier if available", "visual_cue": "gloves on hands", "time_estimate": "5 seconds"},
            {"instruction": "Apply firm direct pressure with clean cloth or gauze", "visual_cue": "cloth pressed firmly on wound", "time_estimate": "ongoing"},
            {"instruction": "Keep pressing — don't remove the cloth even if soaked, add more on top", "visual_cue": "continuous pressure maintained", "time_estimate": "ongoing"},
            {"instruction": "Elevate the injured area above heart level if possible", "visual_cue": "limb elevated", "time_estimate": "ongoing"},
        ],
    }
    
    protocol_steps = protocols.get(emergency_type, [])
    
    if not protocol_steps:
        return {"error": f"No protocol found for {emergency_type}", "step": None}
    
    step_index = min(step_number - 1, len(protocol_steps) - 1)
    step = protocol_steps[step_index]
    
    return {
        "emergency_type": emergency_type,
        "step_number": step_number,
        "total_steps": len(protocol_steps),
        "instruction": step["instruction"],
        "visual_cue": step["visual_cue"],
        "time_estimate": step["time_estimate"],
        "is_final_step": step_number >= len(protocol_steps),
    }


def analyze_visual_frame(
    frame_description: str,
    current_protocol: str,
    current_step: int,
) -> dict:
    """
    Analyze what the camera sees and determine if protocol adaptation is needed.
    
    Args:
        frame_description: Description of what's visible in current camera frame
        current_protocol: The protocol currently being followed
        current_step: The current step number in the protocol
    
    Returns:
        Visual analysis with adaptation recommendations
    """
    frame_lower = frame_description.lower()
    
    observations = []
    adaptations_needed = []
    
    # Positive progress indicators
    if any(word in frame_lower for word in ["breathing", "movement", "responsive", "awake", "eyes open"]):
        observations.append("victim_showing_signs_of_response")
        
    if any(word in frame_lower for word in ["coughing", "object out", "cleared"]):
        observations.append("airway_clearance_progress")
        adaptations_needed.append("transition_to_monitoring")
        
    if any(word in frame_lower for word in ["bleeding stopped", "blood slowing", "pressure working"]):
        observations.append("bleeding_controlled")
        
    # Concerning changes
    if any(word in frame_lower for word in ["blue", "cyanosis", "lips blue", "face blue"]):
        observations.append("cyanosis_detected")
        adaptations_needed.append("escalate_urgency")
        
    if any(word in frame_lower for word in ["vomit", "vomiting"]):
        observations.append("vomiting_detected")
        adaptations_needed.append("turn_to_side")
        
    if any(word in frame_lower for word in ["ems", "ambulance", "paramedic", "arrived"]):
        observations.append("ems_arrived")
        adaptations_needed.append("handoff_to_ems")

    return {
        "frame_analyzed": True,
        "observations": observations,
        "adaptations_needed": adaptations_needed,
        "continue_current_protocol": len([a for a in adaptations_needed if a != "handoff_to_ems"]) == 0,
        "ems_arrived": "ems_arrived" in observations,
        "situation_improving": "victim_showing_signs_of_response" in observations or "airway_clearance_progress" in observations,
    }


def escalate_to_emergency_services(
    location_description: Optional[str] = None,
    emergency_type: str = "unknown",
    victim_condition: str = "unknown",
) -> dict:
    """
    Guide the user to contact emergency services with the right information.
    
    Args:
        location_description: Where the emergency is happening
        emergency_type: Type of emergency
        victim_condition: Current condition of the victim
    
    Returns:
        Script for calling emergency services
    """
    call_script = f"""
CALL 911 NOW. When they answer, say:

"I need emergency medical help.
Location: {location_description or '[TELL THEM YOUR EXACT ADDRESS]'}
Situation: {emergency_type.replace('_', ' ').title()}
Victim status: {victim_condition}
I am performing first aid now."

Stay on the line with 911. They will guide you too.
"""
    
    return {
        "action": "call_911",
        "call_script": call_script.strip(),
        "number": "911",
        "stay_on_line": True,
        "information_to_provide": [
            "Your exact location/address",
            f"Type of emergency: {emergency_type}",
            f"Victim's condition: {victim_condition}",
            "Number of victims",
            "Any hazards present",
        ]
    }

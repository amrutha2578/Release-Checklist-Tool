STEPS = [
    {"id": "requirements", "label": "Requirements reviewed"},
    {"id": "review", "label": "Code review completed"},
    {"id": "unit-tests", "label": "Unit tests passed"},
    {"id": "integration-tests", "label": "Integration tests passed"},
    {"id": "security", "label": "Security checks completed"},
    {"id": "migrations", "label": "Database migrations verified"},
    {"id": "staging", "label": "Staging deployment completed"},
    {"id": "production", "label": "Production deployment completed"},
    {"id": "monitoring", "label": "Monitoring verified"},
    {"id": "announcement", "label": "Release announcement published"},
]
STEP_IDS = {step["id"] for step in STEPS}

def release_status(completed_steps: list[str]) -> str:
    count = len(set(completed_steps) & STEP_IDS)
    if count == 0:
        return "planned"
    if count == len(STEPS):
        return "done"
    return "ongoing"

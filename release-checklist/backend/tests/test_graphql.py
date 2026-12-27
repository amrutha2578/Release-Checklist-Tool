import asyncio
from app.graphql_schema import schema

def test_checklist_steps_query():
    result = asyncio.run(schema.execute("{ checklistSteps { id label } }", context_value={}))
    assert result.errors is None
    assert len(result.data["checklistSteps"]) == 10

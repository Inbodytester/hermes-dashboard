"""Skills reader.

Reads installed skills from ~/.hermes/skills/ directory.
Each skill is a directory containing a SKILL.md file.
"""

import os
from pathlib import Path
from typing import Any

from .config import SKILLS_DIR


def _parse_skill_dir(skill_dir: Path) -> dict[str, Any] | None:
    """Parse a skill directory into a summary dict."""
    skill_md = skill_dir / "SKILL.md"
    if not skill_md.exists():
        return None

    name = skill_dir.name
    description = ""
    tags: list[str] = []
    version = ""

    try:
        content = skill_md.read_text(encoding="utf-8")
        # Parse YAML frontmatter
        if content.startswith("---"):
            end = content.find("---", 3)
            if end > 0:
                frontmatter = content[3:end].strip()
                for line in frontmatter.splitlines():
                    line = line.strip()
                    if line.startswith("description:"):
                        description = line.split(":", 1)[1].strip().strip('"').strip("'")
                    elif line.startswith("tags:"):
                        tag_str = line.split(":", 1)[1].strip()
                        if tag_str.startswith("["):
                            tags = [t.strip().strip('"').strip("'") for t in tag_str.strip("[]").split(",")]
                    elif line.startswith("version:"):
                        version = line.split(":", 1)[1].strip()

        # If no description in frontmatter, try first non-empty line after frontmatter
        if not description:
            lines = content.splitlines()
            in_frontmatter = False
            for line in lines:
                if line.strip() == "---":
                    in_frontmatter = not in_frontmatter
                    continue
                if not in_frontmatter and line.strip() and not line.startswith("#"):
                    description = line.strip()[:120]
                    break
    except Exception:
        pass

    return {
        "name": name,
        "description": description or f"Skill: {name}",
        "tags": tags,
        "version": version,
        "enabled": True,  # All installed skills are considered enabled
        "path": str(skill_dir),
    }


def list_skills() -> list[dict[str, Any]]:
    """List all installed skills from ~/.hermes/skills/."""
    if not SKILLS_DIR.exists():
        return []

    skills = []
    # Skills can be in category subdirectories or directly in skills/
    for item in sorted(SKILLS_DIR.iterdir()):
        if item.is_dir():
            # Check if it's a direct skill (has SKILL.md) or a category dir
            if (item / "SKILL.md").exists():
                parsed = _parse_skill_dir(item)
                if parsed:
                    skills.append(parsed)
            else:
                # Category directory — scan subdirectories
                for sub in sorted(item.iterdir()):
                    if sub.is_dir() and (sub / "SKILL.md").exists():
                        parsed = _parse_skill_dir(sub)
                        if parsed:
                            skills.append(parsed)

    return skills


def update_skill(name: str, enabled: bool) -> dict[str, Any]:
    """Update a skill's enabled status (dashboard-local tracking)."""
    skills = list_skills()
    for skill in skills:
        if skill["name"] == name:
            skill["enabled"] = enabled
            return skill
    raise KeyError(f"Unknown skill: {name}")

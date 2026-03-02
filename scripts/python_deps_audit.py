#!/usr/bin/env python3
"""
Python Dependency Audit Tool (Lightweight Version)
==================================================
This script audits Python microservices dependencies using pip-audit.
It generates lock files with resolved dependencies.

Usage:
    python scripts/python_deps_audit.py
    python scripts/python_deps_audit.py --service ie-extractor
"""

import os
import sys
import json
import subprocess
import argparse
from pathlib import Path
from typing import Dict, List, Tuple, Optional

SCRIPT_DIR = Path(__file__).parent.resolve()
PROJECT_ROOT = SCRIPT_DIR.parent
MICROSERVICES_DIR = PROJECT_ROOT / "microservices"
OUTPUT_DIR = PROJECT_ROOT / "reports" / "python_deps"


def ensure_dir(path: Path) -> None:
    """Ensure directory exists."""
    path.mkdir(parents=True, exist_ok=True)


def get_python_version() -> str:
    """Get current Python version."""
    return f"{sys.version_info.major}.{sys.version_info.minor}"


def run_command(cmd: List[str], cwd: Optional[Path] = None) -> Tuple[int, str, str]:
    """Run a command and return (returncode, stdout, stderr)."""
    try:
        result = subprocess.run(
            cmd,
            cwd=cwd,
            capture_output=True,
            text=True,
            timeout=300
        )
        return result.returncode, result.stdout, result.stderr
    except subprocess.TimeoutExpired:
        return -1, "", "Command timed out"
    except Exception as e:
        return -1, "", str(e)


def install_pip_audit() -> bool:
    """Install pip-audit if not already installed."""
    print("Checking pip-audit installation...")
    cmd = [sys.executable, "-m", "pip", "show", "pip-audit"]
    returncode, _, _ = run_command(cmd)
    
    if returncode != 0:
        print("Installing pip-audit...")
        cmd = [sys.executable, "-m", "pip", "install", "pip-audit"]
        returncode, stdout, stderr = run_command(cmd)
        if returncode != 0:
            print(f"Failed to install pip-audit: {stderr}")
            return False
    return True


def resolve_dependencies(requirements_file: Path) -> Tuple[bool, List[str]]:
    """
    Resolve dependencies and return list of installed packages.
    """
    cmd = [
        sys.executable, "-m", "pip", "install",
        "-r", str(requirements_file),
        "--dry-run",
        "--ignore-installed"
    ]
    
    returncode, stdout, stderr = run_command(cmd)
    
    packages = []
    if returncode == 0:
        for line in stdout.split('\n'):
            if 'Installing' in line and '==' in line:
                parts = line.split()
                for i, part in enumerate(parts):
                    if part == 'Installing' and i + 1 < len(parts):
                        pkg = parts[i + 1]
                        if '==' in pkg:
                            packages.append(pkg)
    
    return returncode == 0, packages


def generate_lock_file(requirements_file: Path, lock_file: Path) -> bool:
    """
    Generate requirements.lock file with pinned versions.
    """
    print(f"  Generating lock file...")
    
    cmd = [
        sys.executable, "-m", "pip", "freeze"
    ]
    
    returncode, stdout, stderr = run_command(cmd, cwd=requirements_file.parent)
    
    if returncode != 0:
        print(f"    Warning: Could not generate freeze output")
        return False
    
    with open(lock_file, 'w') as f:
        f.write(f"# Locked dependencies for {requirements_file.name}\n")
        f.write(f"# Generated: python_deps_audit.py\n")
        f.write(f"# Python version: {get_python_version()}\n")
        f.write(f"# Generated at: {Path(__file__).stat().st_mtime}\n\n")
        
        required_pkgs = []
        if requirements_file.exists():
            with open(requirements_file) as rf:
                for line in rf:
                    line = line.strip()
                    if line and not line.startswith('#'):
                        pkg_name = line.split('==')[0].split('>')[0].split('<')[0].strip()
                        if pkg_name:
                            required_pkgs.append(pkg_name)
        
        for line in stdout.split('\n'):
            line = line.strip()
            if '==' in line:
                pkg_name = line.split('==')[0].strip()
                if not required_pkgs or pkg_name.lower() in [p.lower() for p in required_pkgs]:
                    f.write(line + '\n')
    
    print(f"    Lock file created: {lock_file.name}")
    return True


def audit_with_pip_audit(requirements_file: Path) -> Dict:
    """
    Run pip-audit on requirements file.
    """
    cmd = [
        sys.executable, "-m", "pip_audit",
        "-r", str(requirements_file),
        "--format", "json",
        "--progress-spinner", "off"
    ]
    
    returncode, stdout, stderr = run_command(cmd, cwd=requirements_file.parent)
    
    result = {
        "file": str(requirements_file.relative_to(PROJECT_ROOT)),
        "vulnerabilities": [],
        "dependencies": [],
        "audit_status": "unknown"
    }
    
    if stdout.strip():
        try:
            data = json.loads(stdout)
            result["dependencies"] = data.get("dependencies", [])
            
            vuln_count = 0
            for dep in data.get("dependencies", []):
                if dep.get("vulns"):
                    vuln_count += 1
                    result["vulnerabilities"].append({
                        "name": dep.get("name"),
                        "version": dep.get("version"),
                        "vulns": dep.get("vulns", [])
                    })
            
            result["audit_status"] = "vulnerable" if vuln_count > 0 else "clean"
        except json.JSONDecodeError:
            result["audit_status"] = "error"
            result["error"] = stdout[:500]
    
    return result


def audit_with_pip(requirements_file: Path) -> Dict:
    """
    Fallback audit using pip (check for known vulnerabilities).
    """
    cmd = [
        sys.executable, "-m", "pip", "list",
        "--format=freeze"
    ]
    
    returncode, stdout, stderr = run_command(cmd, cwd=requirements_file.parent)
    
    result = {
        "file": str(requirements_file.relative_to(PROJECT_ROOT)),
        "packages": [],
        "audit_status": "no_vuln_check"
    }
    
    if returncode == 0:
        packages = []
        for line in stdout.split('\n'):
            if '==' in line:
                packages.append(line.strip())
        result["packages"] = packages
    
    return result


def process_microservice(service_dir: Path) -> Dict:
    """
    Process a single microservice.
    """
    service_name = service_dir.name
    print(f"\nProcessing: {service_name}")
    
    requirements_file = service_dir / "requirements.txt"
    lock_file = service_dir / "requirements.lock"
    
    result = {
        "service": service_name,
        "requirements_file": str(requirements_file.relative_to(PROJECT_ROOT)),
        "lock_generated": False,
        "audit": None,
        "success": False
    }
    
    if not requirements_file.exists():
        print(f"  Warning: requirements.txt not found")
        return result
    
    lock_result = generate_lock_file(requirements_file, lock_file)
    result["lock_generated"] = lock_result
    
    audit_result = audit_with_pip_audit(requirements_file)
    result["audit"] = audit_result
    
    if audit_result.get("audit_status") == "unknown":
        audit_result = audit_with_pip(requirements_file)
        result["audit"] = audit_result
    
    result["success"] = True
    return result


def main():
    parser = argparse.ArgumentParser(description="Audit Python microservices dependencies")
    parser.add_argument("--service", "-s", help="Process specific service only", default=None)
    parser.add_argument("--output", "-o", help="Output directory", default=None)
    args = parser.parse_args()
    
    if args.output:
        global OUTPUT_DIR
        OUTPUT_DIR = Path(args.output)
    
    ensure_dir(OUTPUT_DIR)
    
    if not install_pip_audit():
        print("Warning: pip-audit not available, using fallback method")
    
    microservices = []
    if args.service:
        service_dir = MICROSERVICES_DIR / args.service
        if service_dir.exists():
            microservices.append(service_dir)
        else:
            print(f"Error: Service {args.service} not found")
            sys.exit(1)
    else:
        microservices = [d for d in MICROSERVICES_DIR.iterdir() if d.is_dir()]
    
    print("=" * 60)
    print("Python Microservice Dependency Audit")
    print("=" * 60)
    print(f"Python version: {get_python_version()}")
    print(f"Microservices: {len(microservices)}")
    
    all_results = []
    
    for service_dir in sorted(microservices):
        result = process_microservice(service_dir)
        all_results.append(result)
        
        if result.get("success"):
            audit = result.get("audit", {})
            status = audit.get("audit_status", "unknown")
            vuln_count = len(audit.get("vulnerabilities", []))
            print(f"  Status: {status}, Vulnerabilities: {vuln_count}")
    
    vulnerable_services = sum(
        1 for r in all_results 
        if r.get("audit", {}).get("audit_status") == "vulnerable"
    )
    
    results_file = OUTPUT_DIR / "audit_results.json"
    with open(results_file, 'w') as f:
        json.dump(all_results, f, indent=2)
    
    print("\n" + "=" * 60)
    print("SUMMARY")
    print("=" * 60)
    print(f"Total services: {len(all_results)}")
    print(f"Vulnerable services: {vulnerable_services}")
    print(f"Results: {results_file}")
    
    if vulnerable_services > 0:
        print("\nWARNING: Some services have vulnerabilities!")
        for r in all_results:
            if r.get("audit", {}).get("audit_status") == "vulnerable":
                vulns = r["audit"].get("vulnerabilities", [])
                print(f"  - {r['service']}: {len(vulns)} vulnerability(ies)")
                for v in vulns[:3]:
                    print(f"      {v.get('name')} {v.get('version')}")
        sys.exit(1)


if __name__ == "__main__":
    main()

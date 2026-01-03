#!/usr/bin/env python3
"""
Download MediaPipe models for offline use.
Run this script once to download the hand_landmarker model.
"""

import os
import urllib.request
from pathlib import Path


MODELS = {
    "hand_landmarker.task": "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task"
}

def download_file(url: str, dest: Path):
    """Download a file with progress indication."""
    print(f"Downloading: {dest.name}")
    print(f"From: {url}")

    try:
        urllib.request.urlretrieve(url, dest)
        print(f"Saved to: {dest}")
        print()
    except Exception as e:
        print(f"Error downloading: {e}")
        return False

    return True


def main():
    # Get project root
    script_dir = Path(__file__).parent
    project_dir = script_dir.parent
    models_dir = project_dir / "frontend" / "models"

    # Create models directory
    models_dir.mkdir(parents=True, exist_ok=True)

    print("=" * 50)
    print("  MediaPipe Model Downloader")
    print("=" * 50)
    print()
    print(f"Models will be saved to: {models_dir}")
    print()

    # Download each model
    success = True
    for filename, url in MODELS.items():
        dest = models_dir / filename
        if dest.exists():
            print(f"Already exists: {filename}")
            print()
        else:
            if not download_file(url, dest):
                success = False

    if success:
        print("=" * 50)
        print("  All models downloaded successfully!")
        print("=" * 50)
    else:
        print("=" * 50)
        print("  Some downloads failed. Please check your internet connection.")
        print("=" * 50)


if __name__ == "__main__":
    main()

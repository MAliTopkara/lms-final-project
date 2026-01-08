#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Generate a simple 20-question OMR form for testing
"""

import cv2
import numpy as np
import sys

# Encoding fix for Windows
if sys.platform == 'win32':
    import io
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8', errors='replace')


def generate_omr_form():
    """Generate a simple 20-question OMR form."""

    # Canvas size
    width = 800
    height = 1100

    # Create white canvas
    canvas = np.ones((height, width, 3), dtype=np.uint8) * 255

    # Colors
    black = (0, 0, 0)
    gray = (128, 128, 128)

    # ========================================
    # 1. Draw corner markers (black squares)
    # ========================================
    marker_size = 30
    margin = 30

    corners = [
        (margin, margin),                           # Top-left
        (width - margin - marker_size, margin),     # Top-right
        (margin, height - margin - marker_size),    # Bottom-left
        (width - margin - marker_size, height - margin - marker_size)  # Bottom-right
    ]

    for x, y in corners:
        cv2.rectangle(canvas, (x, y), (x + marker_size, y + marker_size), black, -1)

    # ========================================
    # 2. Draw title
    # ========================================
    title_y = 80
    cv2.putText(canvas, "OPTICAL MARK READER TEST FORM",
                (width // 2 - 280, title_y),
                cv2.FONT_HERSHEY_SIMPLEX, 0.8, black, 2)
    cv2.putText(canvas, "20 Questions - 5 Options (A, B, C, D, E)",
                (width // 2 - 230, title_y + 30),
                cv2.FONT_HERSHEY_SIMPLEX, 0.5, gray, 1)

    # ========================================
    # 3. Draw student info section
    # ========================================
    info_y = 140
    cv2.putText(canvas, "Name: _________________________",
                (80, info_y), cv2.FONT_HERSHEY_SIMPLEX, 0.5, black, 1)
    cv2.putText(canvas, "ID: ___________",
                (450, info_y), cv2.FONT_HERSHEY_SIMPLEX, 0.5, black, 1)

    # ========================================
    # 4. Draw answer grid
    # ========================================

    # Grid parameters
    num_questions = 20
    num_options = 5
    options = ['A', 'B', 'C', 'D', 'E']

    # Grid positioning
    grid_start_x = 80
    grid_start_y = 200

    bubble_radius = 12
    option_spacing_x = 40  # Horizontal space between bubbles
    question_spacing_y = 35  # Vertical space between questions

    # Draw header row (A, B, C, D, E)
    header_y = grid_start_y - 30
    for i, opt in enumerate(options):
        opt_x = grid_start_x + i * option_spacing_x
        cv2.putText(canvas, opt, (opt_x - 5, header_y),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.6, black, 2)

    # Draw questions and bubbles
    for q in range(num_questions):
        row_y = grid_start_y + q * question_spacing_y

        # Question number
        q_num = str(q + 1)
        cv2.putText(canvas, f"{q_num}.", (grid_start_x - 40, row_y + 5),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, black, 1)

        # Draw bubbles for each option
        for i in range(num_options):
            bubble_x = grid_start_x + i * option_spacing_x
            bubble_y = row_y

            # Draw circle (bubble)
            cv2.circle(canvas, (bubble_x, bubble_y), bubble_radius, black, 2)

    # ========================================
    # 5. Draw instructions
    # ========================================
    instr_y = grid_start_y + num_questions * question_spacing_y + 60
    cv2.putText(canvas, "INSTRUCTIONS:",
                (80, instr_y), cv2.FONT_HERSHEY_SIMPLEX, 0.6, black, 2)
    cv2.putText(canvas, "1. Use a dark pen to fill the circles completely",
                (80, instr_y + 25), cv2.FONT_HERSHEY_SIMPLEX, 0.4, gray, 1)
    cv2.putText(canvas, "2. Make sure all 4 corner markers are visible",
                (80, instr_y + 45), cv2.FONT_HERSHEY_SIMPLEX, 0.4, gray, 1)
    cv2.putText(canvas, "3. Do not fold or damage the form",
                (80, instr_y + 65), cv2.FONT_HERSHEY_SIMPLEX, 0.4, gray, 1)

    # ========================================
    # 6. Save form
    # ========================================
    output_path = "omr_form_20q_blank.jpg"
    cv2.imwrite(output_path, canvas)
    print(f"✅ 20-question OMR form generated: {output_path}")
    print(f"   Dimensions: {width}x{height}")
    print(f"   Bubble radius: {bubble_radius}px")
    print(f"   Grid start: ({grid_start_x}, {grid_start_y})")

    # ========================================
    # 7. Create template JSON for this form
    # ========================================
    x_centers = [grid_start_x + i * option_spacing_x for i in range(num_options)]
    y_centers = [grid_start_y + q * question_spacing_y for q in range(num_questions)]

    template = {
        "key": "lms_omr_20q",
        "version": "1.0",
        "config": {
            "page": {
                "width": width,
                "height": height
            },
            "choices": options,
            "num_questions": num_questions,
            "grid": {
                "x_centers": x_centers,
                "y_centers": y_centers,
                "radius": bubble_radius
            }
        }
    }

    import json
    template_path = "template_20q.json"
    with open(template_path, 'w', encoding='utf-8') as f:
        json.dump(template, f, indent=2, ensure_ascii=False)

    print(f"✅ Template JSON created: {template_path}")

    return canvas, template


if __name__ == '__main__':
    generate_omr_form()

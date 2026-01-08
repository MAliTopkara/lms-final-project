#!/usr/bin/env python3
"""
Precise calibration by analyzing the actual form template.
Based on visual inspection of the debug images and known answer key.
"""

import cv2
import numpy as np

def main():
    # Load the warped image
    img = cv2.imread('debug_warped.jpg')
    if img is None:
        print("Error: Cannot load debug_warped.jpg")
        return

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    h, w = gray.shape

    print(f"Image size: {w}x{h}")
    print("="*70)

    # Known answer key for verification
    answer_key = {
        1: 'B', 2: 'C', 3: 'C', 4: 'B', 5: 'E',
        6: 'A', 7: 'B', 8: 'C', 9: 'D', 10: 'E',
        11: 'C', 12: 'D', 13: 'E', 14: 'A', 15: 'B',
        16: 'C', 17: 'D', 18: 'E', 19: 'A', 20: 'B',
        21: 'C', 22: 'D', 23: 'B', 24: 'B', 25: 'C'
    }

    # Current calibration (that's giving wrong results - 1 column left shift)
    current_first_x_pct = 0.0875
    current_spacing_pct = 0.04625

    print("\nCURRENT CALIBRATION (producing 1-column-left error):")
    print(f"first_option_x_pct = {current_first_x_pct}")
    print(f"option_spacing_pct = {current_spacing_pct}")

    # Calculate where current calibration is looking
    print(f"\nCurrent calculated X positions for options A-E:")
    options = ['A', 'B', 'C', 'D', 'E']
    current_positions = []
    for i, opt in enumerate(options):
        x_pct = current_first_x_pct + i * current_spacing_pct
        x_px = int(w * x_pct)
        current_positions.append(x_px)
        print(f"  Option {opt}: {x_px:4d}px ({x_pct:.5f})")

    # The problem: we're reading 1 column LEFT
    # This means when actual answer is B, we're reading A
    # So the actual B bubble is at the position we're calling C

    # If current position reads A, actual position has B filled
    # Therefore: actual_B_position = current_A_position
    # Which means: actual positions are shifted RIGHT by one column

    print("\n" + "="*70)
    print("ANALYSIS:")
    print("="*70)
    print("When actual answer is B, we read A -> we're looking 1 column LEFT")
    print("This means actual bubble positions are 1 spacing to the RIGHT")
    print("\nIf we're looking at position X for option A,")
    print("but the real A bubble is actually to the right,")
    print("then actual_A_position = current_B_position")

    # Corrected calibration: shift right by one column spacing
    corrected_first_x_pct = current_first_x_pct + current_spacing_pct
    corrected_spacing_pct = current_spacing_pct  # Spacing stays the same

    print("\n" + "="*70)
    print("CORRECTED CALIBRATION (shift RIGHT by 1 column):")
    print("="*70)
    print(f"first_option_x_pct = {corrected_first_x_pct:.5f}  # {current_first_x_pct} + {current_spacing_pct}")
    print(f"option_spacing_pct = {corrected_spacing_pct:.5f}")

    # Show corrected positions
    print(f"\nCorrected X positions for options A-E:")
    corrected_positions = []
    for i, opt in enumerate(options):
        x_pct = corrected_first_x_pct + i * corrected_spacing_pct
        x_px = int(w * x_pct)
        corrected_positions.append(x_px)
        print(f"  Option {opt}: {x_px:4d}px ({x_pct:.5f})")

    # Visualize the difference
    vis_img = img.copy()

    # Draw current (wrong) positions in RED
    y_test = 295  # Approximate first row
    for i, x_px in enumerate(current_positions):
        cv2.circle(vis_img, (x_px, y_test), 12, (0, 0, 255), 2)
        cv2.putText(vis_img, f"{options[i]}", (x_px-5, y_test-20),
                   cv2.FONT_HERSHEY_SIMPLEX, 0.4, (0, 0, 255), 1)
        cv2.putText(vis_img, "OLD", (x_px-10, y_test-30),
                   cv2.FONT_HERSHEY_SIMPLEX, 0.3, (0, 0, 255), 1)

    # Draw corrected positions in GREEN
    y_test2 = 315
    for i, x_px in enumerate(corrected_positions):
        cv2.circle(vis_img, (x_px, y_test2), 12, (0, 255, 0), 2)
        cv2.putText(vis_img, f"{options[i]}", (x_px-5, y_test2+25),
                   cv2.FONT_HERSHEY_SIMPLEX, 0.4, (0, 255, 0), 1)
        cv2.putText(vis_img, "NEW", (x_px-10, y_test2+35),
                   cv2.FONT_HERSHEY_SIMPLEX, 0.3, (0, 255, 0), 1)

    cv2.imwrite('debug_calibration_comparison.jpg', vis_img)
    print(f"\nVisualization saved as: debug_calibration_comparison.jpg")
    print("  RED circles = current (wrong) positions")
    print("  GREEN circles = corrected positions (shifted right)")

    # Alternative approach: try different spacings
    print("\n" + "="*70)
    print("ALTERNATIVE CALIBRATIONS TO TEST:")
    print("="*70)

    # Maybe the spacing is also wrong?
    # Let's try a few variations
    test_configs = [
        # (first_x_pct, spacing_pct, description)
        (corrected_first_x_pct, corrected_spacing_pct, "Simple shift right by 1 column"),
        (0.1300, 0.04625, "Try starting further right"),
        (0.1065, 0.0480, "Slightly larger spacing"),
        (0.1100, 0.0470, "Middle ground"),
    ]

    for idx, (first_x, spacing, desc) in enumerate(test_configs):
        print(f"\nConfig {idx+1}: {desc}")
        print(f"  first_option_x_pct = {first_x:.5f}")
        print(f"  option_spacing_pct = {spacing:.5f}")
        print(f"  Positions: ", end="")
        for i in range(5):
            x_px = int(w * (first_x + i * spacing))
            print(f"{options[i]}={x_px}", end=" ")
        print()

if __name__ == '__main__':
    main()

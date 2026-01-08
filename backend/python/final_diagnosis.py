#!/usr/bin/env python3
"""
Final diagnosis - create a visual comparison of expected vs detected.
"""

import cv2
import numpy as np

# Fixed answer key
ANSWER_KEY = {
    1: 'B', 2: 'C', 3: 'C', 4: 'B', 5: 'E',
    6: 'A', 7: 'B', 8: 'C', 9: 'D', 10: 'E',
    11: 'C', 12: 'D', 13: 'E', 14: 'A', 15: 'B',
    16: 'C', 17: 'D', 18: 'E', 19: 'A', 20: 'B',
    21: 'C', 22: 'D', 23: 'B', 24: 'B', 25: 'C'
}

def main():
    img = cv2.imread('debug_warped.jpg')
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    h, w = gray.shape

    # Simple preprocessing
    processed = cv2.GaussianBlur(gray, (3, 3), 0)

    # Current calibration
    first_x_pct = 0.14250
    spacing_pct = 0.04850
    first_y_pct = 0.268
    last_y_pct = 0.928
    question_count = 25

    row_spacing = (last_y_pct - first_y_pct) / (question_count - 1)

    options = ['A', 'B', 'C', 'D', 'E']
    option_x_pcts = [first_x_pct + i * spacing_pct for i in range(5)]

    # Create visualization
    vis = img.copy()

    print("Visual diagnosis:")
    print("="*80)
    print(f"Image size: {w}x{h}")
    print(f"\nBubble X positions:")
    for i, opt in enumerate(options):
        x = int(w * option_x_pcts[i])
        print(f"  {opt}: {x}px ({option_x_pcts[i]:.5f})")

    print(f"\nMarking expected answer positions in GREEN...")
    print(f"Marking grid positions in RED...")

    for q in range(1, 26):
        row_y = int(h * (first_y_pct + (q-1) * row_spacing))
        expected_opt = ANSWER_KEY[q]
        expected_idx = options.index(expected_opt)

        # Draw all grid positions in RED
        for i, opt in enumerate(options):
            col_x = int(w * option_x_pcts[i])
            cv2.circle(vis, (col_x, row_y), 12, (0, 0, 255), 1)

        # Draw expected answer in GREEN (thick)
        expected_x = int(w * option_x_pcts[expected_idx])
        cv2.circle(vis, (expected_x, row_y), 14, (0, 255, 0), 3)
        cv2.putText(vis, expected_opt, (expected_x-5, row_y-20),
                   cv2.FONT_HERSHEY_SIMPLEX, 0.4, (0, 255, 0), 2)

    # Save
    cv2.imwrite('debug_expected_vs_grid.jpg', vis)
    print(f"\nSaved debug_expected_vs_grid.jpg")
    print(f"GREEN circles = where filled bubbles SHOULD be (answer key)")
    print(f"RED circles = where algorithm is looking")
    print(f"\nIf green and red don't align, the grid calibration is wrong!")

if __name__ == '__main__':
    main()

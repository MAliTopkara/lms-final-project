#!/usr/bin/env python3
"""
Test fixing column bias by normalizing scores.
The issue: Column A is systematically darker than other columns.
Solution: Calculate column bias and compensate for it.
"""

import cv2
import numpy as np
import json

def score_bubble(gray, x, y, radius=12):
    """Score how dark/filled a circular bubble region is."""
    h, w = gray.shape
    x, y, r = int(x), int(y), int(radius)

    x1, x2 = max(0, x - r), min(w, x + r)
    y1, y2 = max(0, y - r), min(h, y + r)

    if x2 <= x1 or y2 <= y1:
        return 0.0

    region = gray[y1:y2, x1:x2].copy()
    mask_h, mask_w = region.shape

    yy, xx = np.ogrid[:mask_h, :mask_w]
    center_x = (x - x1)
    center_y = (y - y1)
    dist = np.sqrt((xx - center_x)**2 + (yy - center_y)**2)
    circular_mask = dist <= r

    circle_pixels = region[circular_mask]

    if len(circle_pixels) == 0:
        return 0.0

    mean_val = np.mean(circle_pixels)
    darkness_score = (255 - mean_val) / 255.0

    return darkness_score

def main():
    # Load and preprocess
    img = cv2.imread('debug_warped.jpg')
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    enhanced = clahe.apply(gray)
    processed = cv2.GaussianBlur(enhanced, (3, 3), 0)

    h, w = gray.shape

    # Answer key
    answer_key = {
        1: 'B', 2: 'C', 3: 'C', 4: 'B', 5: 'E',
        6: 'A', 7: 'B', 8: 'C', 9: 'D', 10: 'E',
        11: 'C', 12: 'D', 13: 'E', 14: 'A', 15: 'B',
        16: 'C', 17: 'D', 18: 'E', 19: 'A', 20: 'B',
        21: 'C', 22: 'D', 23: 'B', 24: 'B', 25: 'C'
    }

    # Grid calibration
    first_option_x_pct = 0.13375
    option_spacing_pct = 0.04625
    first_row_y_pct = 0.268
    last_row_y_pct = 0.928
    question_count = 25

    row_spacing = (last_row_y_pct - first_row_y_pct) / (question_count - 1)

    options = ['A', 'B', 'C', 'D', 'E']
    option_x_pcts = [first_option_x_pct + i * option_spacing_pct for i in range(5)]
    bubble_radius = int(w * 0.016)

    # Step 1: Calculate baseline column bias (average darkness per column across all rows)
    print("Calculating column bias...")
    column_baselines = {opt: [] for opt in options}

    for q in range(1, 26):
        row_y = int(h * (first_row_y_pct + (q-1) * row_spacing))

        for i, opt in enumerate(options):
            col_x = int(w * option_x_pcts[i])
            score = score_bubble(processed, col_x, row_y, bubble_radius)
            column_baselines[opt].append(score)

    # Calculate median for each column (more robust than mean)
    column_bias = {}
    for opt in options:
        column_bias[opt] = np.median(column_baselines[opt])

    print("\nColumn bias (median darkness per column):")
    for opt in options:
        print(f"  {opt}: {column_bias[opt]:.4f}")

    # Find the lightest column as baseline
    min_bias = min(column_bias.values())
    print(f"\nMinimum bias: {min_bias:.4f}")

    # Normalize column biases to the lightest column
    column_adjustments = {}
    for opt in options:
        column_adjustments[opt] = column_bias[opt] - min_bias

    print("\nColumn adjustments (subtract from raw score):")
    for opt in options:
        print(f"  {opt}: -{column_adjustments[opt]:.4f}")

    # Step 2: Apply bias correction and detect
    print("\n" + "="*80)
    print("Detection with bias correction:")
    print("="*80)

    correct_count = 0
    detected_count = 0

    for q in range(1, 26):
        row_y = int(h * (first_row_y_pct + (q-1) * row_spacing))

        raw_scores = []
        corrected_scores = []

        for i, opt in enumerate(options):
            col_x = int(w * option_x_pcts[i])
            raw_score = score_bubble(processed, col_x, row_y, bubble_radius)

            # Apply bias correction
            corrected_score = raw_score - column_adjustments[opt]

            raw_scores.append(raw_score)
            corrected_scores.append(corrected_score)

        # Find max in corrected scores
        max_corrected_idx = corrected_scores.index(max(corrected_scores))
        detected_opt = options[max_corrected_idx]
        correct_opt = answer_key[q]

        # Decision: mark as filled if it stands out
        max_corr = max(corrected_scores)
        sorted_corr = sorted(corrected_scores, reverse=True)
        second_corr = sorted_corr[1] if len(sorted_corr) > 1 else min(corrected_scores)

        diff_from_second = max_corr - second_corr

        # Threshold for "stands out"
        is_marked = diff_from_second > 0.015  # Lowered threshold

        status = "OK" if detected_opt == correct_opt else "XX"

        if is_marked:
            detected_count += 1
            if detected_opt == correct_opt:
                correct_count += 1

        print(f"Q{q:2d} [{status}] Correct={correct_opt}, Detected={detected_opt if is_marked else 'None':4s} | diff={diff_from_second:.3f}")

    print("\n" + "="*80)
    print(f"RESULTS: {correct_count}/{detected_count} correct (out of 25 total)")
    print(f"Accuracy: {100*correct_count/25:.1f}%")
    print("="*80)

if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""
Analyze actual darkness values of filled vs unfilled bubbles.
This will help us calibrate the detection threshold properly.
"""

import cv2
import numpy as np
import json

def score_bubble(gray, x, y, radius=12):
    """Score how dark/filled a circular bubble region is."""
    h, w = gray.shape
    x, y, r = int(x), int(y), int(radius)

    # Bounds check
    x1, x2 = max(0, x - r), min(w, x + r)
    y1, y2 = max(0, y - r), min(h, y + r)

    if x2 <= x1 or y2 <= y1:
        return 0.0, 0

    # Create circular mask
    region = gray[y1:y2, x1:x2].copy()
    mask_h, mask_w = region.shape

    # Create circular mask centered on the region
    yy, xx = np.ogrid[:mask_h, :mask_w]
    center_x = (x - x1)
    center_y = (y - y1)
    dist = np.sqrt((xx - center_x)**2 + (yy - center_y)**2)
    circular_mask = dist <= r

    # Get pixels within circle
    circle_pixels = region[circular_mask]

    if len(circle_pixels) == 0:
        return 0.0, 0

    # Mean darkness (inverted so darker = higher score)
    mean_val = np.mean(circle_pixels)
    darkness_score = (255 - mean_val) / 255.0

    return darkness_score, mean_val

def main():
    # Load the warped image
    img = cv2.imread('debug_warped.jpg')
    if img is None:
        print("Error: Cannot load debug_warped.jpg")
        return

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    h, w = gray.shape

    # Apply preprocessing (same as in omr_processor.py)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    enhanced = clahe.apply(gray)
    processed = cv2.GaussianBlur(enhanced, (3, 3), 0)

    # Known answer key
    answer_key = {
        1: 'B', 2: 'C', 3: 'C', 4: 'B', 5: 'E',
        6: 'A', 7: 'B', 8: 'C', 9: 'D', 10: 'E',
        11: 'C', 12: 'D', 13: 'E', 14: 'A', 15: 'B',
        16: 'C', 17: 'D', 18: 'E', 19: 'A', 20: 'B',
        21: 'C', 22: 'D', 23: 'B', 24: 'B', 25: 'C'
    }

    # Grid calibration (corrected values)
    first_option_x_pct = 0.13375
    option_spacing_pct = 0.04625
    first_row_y_pct = 0.268
    last_row_y_pct = 0.928
    question_count = 25

    row_spacing = (last_row_y_pct - first_row_y_pct) / (question_count - 1)

    options = ['A', 'B', 'C', 'D', 'E']
    option_x_pcts = [first_option_x_pct + i * option_spacing_pct for i in range(5)]

    bubble_radius = int(w * 0.016)

    print(f"Analyzing bubble darkness for all 25 questions")
    print("="*80)

    filled_scores = []
    unfilled_scores = []

    for q in range(1, 26):
        row_y = int(h * (first_row_y_pct + (q-1) * row_spacing))
        correct_answer = answer_key[q]

        scores = {}

        for i, opt in enumerate(options):
            col_x = int(w * option_x_pcts[i])
            score, mean_brightness = score_bubble(processed, col_x, row_y, bubble_radius)
            scores[opt] = (score, mean_brightness)

            # Categorize as filled or unfilled
            if opt == correct_answer:
                filled_scores.append(score)
            else:
                unfilled_scores.append(score)

        # Print this question
        correct_score = scores[correct_answer][0]
        max_opt = max(scores.keys(), key=lambda k: scores[k][0])
        max_score = scores[max_opt][0]

        status = "OK" if max_opt == correct_answer else "XX"

        print(f"Q{q:2d} [{status}] Correct={correct_answer}(score={correct_score:.3f}) | Detected={max_opt}(score={max_score:.3f})")
        print(f"      Scores: ", end="")
        for opt in options:
            score, brightness = scores[opt]
            marker = "*" if opt == correct_answer else " "
            print(f"{opt}={score:.3f}{marker} ", end="")
        print()

    print("\n" + "="*80)
    print("STATISTICAL ANALYSIS:")
    print("="*80)

    filled_scores = np.array(filled_scores)
    unfilled_scores = np.array(unfilled_scores)

    print(f"\nFILLED BUBBLES (n={len(filled_scores)}):")
    print(f"  Mean:   {np.mean(filled_scores):.4f}")
    print(f"  Median: {np.median(filled_scores):.4f}")
    print(f"  Min:    {np.min(filled_scores):.4f}")
    print(f"  Max:    {np.max(filled_scores):.4f}")
    print(f"  Std:    {np.std(filled_scores):.4f}")

    print(f"\nUNFILLED BUBBLES (n={len(unfilled_scores)}):")
    print(f"  Mean:   {np.mean(unfilled_scores):.4f}")
    print(f"  Median: {np.median(unfilled_scores):.4f}")
    print(f"  Min:    {np.min(unfilled_scores):.4f}")
    print(f"  Max:    {np.max(unfilled_scores):.4f}")
    print(f"  Std:    {np.std(unfilled_scores):.4f}")

    # Calculate optimal threshold
    print("\n" + "="*80)
    print("RECOMMENDED THRESHOLD:")
    print("="*80)

    # Optimal threshold is between the distributions
    # Use the midpoint or slightly favor precision
    threshold = (np.mean(filled_scores) + np.mean(unfilled_scores)) / 2

    # Also calculate based on percentiles
    filled_25th = np.percentile(filled_scores, 25)
    unfilled_75th = np.percentile(unfilled_scores, 75)

    print(f"\nMean-based threshold: {threshold:.4f}")
    print(f"  (midpoint between filled mean and unfilled mean)")

    print(f"\nPercentile-based threshold: {unfilled_75th:.4f}")
    print(f"  (75th percentile of unfilled bubbles)")

    print(f"\nConservative threshold: {filled_25th:.4f}")
    print(f"  (25th percentile of filled bubbles - catches weak marks)")

    # Test different thresholds
    print("\n" + "="*80)
    print("THRESHOLD SIMULATION:")
    print("="*80)

    for test_threshold in [0.15, 0.18, 0.20, 0.22, 0.24, 0.26, 0.28]:
        correct = 0
        detected = 0

        idx = 0
        for q in range(1, 26):
            q_scores = []
            for i in range(5):
                if idx < len(filled_scores) + len(unfilled_scores):
                    if i == options.index(answer_key[q]):
                        q_scores.append(filled_scores[q-1])
                    else:
                        # Calculate index in unfilled array
                        uf_idx = (q-1) * 4 + (i if i < options.index(answer_key[q]) else i-1)
                        if uf_idx < len(unfilled_scores):
                            q_scores.append(unfilled_scores[uf_idx])
                        else:
                            q_scores.append(0)

            if q_scores:
                max_score = max(q_scores)
                max_idx = q_scores.index(max_score)

                if max_score > test_threshold:
                    detected += 1
                    if options[max_idx] == answer_key[q]:
                        correct += 1

        print(f"Threshold {test_threshold:.2f}: Correct={correct}/25, Detected={detected}/25")

if __name__ == '__main__':
    main()

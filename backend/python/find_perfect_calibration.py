#!/usr/bin/env python3
"""
Find PERFECT calibration by using the answer key.
We know where the filled bubbles SHOULD be, so we can search for the best parameters.
"""

import cv2
import numpy as np

def score_bubble(gray, x, y, radius=12):
    """Score darkness of a bubble region."""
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

def test_calibration(processed, w, h, first_x_pct, spacing_pct, answer_key):
    """Test a calibration and return accuracy."""
    first_row_y_pct = 0.268
    last_row_y_pct = 0.928
    question_count = 25

    row_spacing = (last_row_y_pct - first_row_y_pct) / (question_count - 1)

    options = ['A', 'B', 'C', 'D', 'E']
    option_x_pcts = [first_x_pct + i * spacing_pct for i in range(5)]
    bubble_radius = int(w * 0.016)

    correct = 0

    for q in range(1, 26):
        row_y = int(h * (first_row_y_pct + (q-1) * row_spacing))

        scores = []
        for i in range(5):
            col_x = int(w * option_x_pcts[i])
            score = score_bubble(processed, col_x, row_y, bubble_radius)
            scores.append(score)

        max_idx = scores.index(max(scores))
        detected = options[max_idx]

        if detected == answer_key[q]:
            correct += 1

    return correct

def main():
    # Load image
    img = cv2.imread('debug_warped.jpg')
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    h, w = gray.shape

    # Preprocess
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    enhanced = clahe.apply(gray)
    processed = cv2.GaussianBlur(enhanced, (3, 3), 0)

    # Answer key
    answer_key = {
        1: 'B', 2: 'C', 3: 'C', 4: 'B', 5: 'E',
        6: 'A', 7: 'B', 8: 'C', 9: 'D', 10: 'E',
        11: 'C', 12: 'D', 13: 'E', 14: 'A', 15: 'B',
        16: 'C', 17: 'D', 18: 'E', 19: 'A', 20: 'B',
        21: 'C', 22: 'D', 23: 'B', 24: 'B', 25: 'C'
    }

    print("Searching for PERFECT calibration...")
    print("="*80)

    best_score = 0
    best_params = None

    # Grid search
    # We know current first_option_x_pct = 0.13375 is close
    # Try variations around it

    for first_x in np.arange(0.10, 0.18, 0.0025):  # Search range
        for spacing in np.arange(0.042, 0.050, 0.0005):  # Search range

            score = test_calibration(processed, w, h, first_x, spacing, answer_key)

            if score > best_score:
                best_score = score
                best_params = (first_x, spacing)

                print(f"NEW BEST: first_x={first_x:.5f}, spacing={spacing:.5f} -> {score}/25 correct")

    print("\n" + "="*80)
    print("BEST CALIBRATION FOUND:")
    print("="*80)

    if best_params:
        first_x, spacing = best_params
        print(f"first_option_x_pct = {first_x:.5f}")
        print(f"option_spacing_pct = {spacing:.5f}")
        print(f"Accuracy: {best_score}/25 = {100*best_score/25:.1f}%")

        # Show positions
        print(f"\nBubble X positions:")
        options = ['A', 'B', 'C', 'D', 'E']
        for i, opt in enumerate(options):
            x_pct = first_x + i * spacing
            x_px = int(w * x_pct)
            print(f"  {opt}: {x_px}px ({x_pct:.5f})")

        # Test question by question
        print("\nQuestion-by-question results:")
        first_row_y_pct = 0.268
        last_row_y_pct = 0.928
        question_count = 25
        row_spacing_val = (last_row_y_pct - first_row_y_pct) / (question_count - 1)

        option_x_pcts = [first_x + i * spacing for i in range(5)]
        bubble_radius = int(w * 0.016)

        for q in range(1, 26):
            row_y = int(h * (first_row_y_pct + (q-1) * row_spacing_val))

            scores = []
            for i in range(5):
                col_x = int(w * option_x_pcts[i])
                score = score_bubble(processed, col_x, row_y, bubble_radius)
                scores.append(score)

            max_idx = scores.index(max(scores))
            detected = options[max_idx]
            correct_ans = answer_key[q]

            status = "OK" if detected == correct_ans else "XX"
            print(f"Q{q:2d} [{status}]: detected={detected}, expected={correct_ans}, scores={[f'{s:.3f}' for s in scores]}")

if __name__ == '__main__':
    main()

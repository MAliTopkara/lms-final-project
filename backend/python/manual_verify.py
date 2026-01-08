#!/usr/bin/env python3
"""
Manual verification tool - click on bubbles to see their positions and darkness.
"""

import cv2
import numpy as np

clicks = []
img_display = None
processed = None

def score_bubble(gray, x, y, radius=12):
    """Score darkness of a bubble region."""
    h, w = gray.shape
    x, y, r = int(x), int(y), int(radius)

    x1, x2 = max(0, x - r), min(w, x + r)
    y1, y2 = max(0, y - r), min(h, y + r)

    if x2 <= x1 or y2 <= y1:
        return 0.0, 0

    region = gray[y1:y2, x1:x2].copy()
    mask_h, mask_w = region.shape

    yy, xx = np.ogrid[:mask_h, :mask_w]
    center_x = (x - x1)
    center_y = (y - y1)
    dist = np.sqrt((xx - center_x)**2 + (yy - center_y)**2)
    circular_mask = dist <= r

    circle_pixels = region[circular_mask]

    if len(circle_pixels) == 0:
        return 0.0, 0

    mean_val = np.mean(circle_pixels)
    darkness_score = (255 - mean_val) / 255.0

    return darkness_score, mean_val

def mouse_callback(event, x, y, flags, param):
    global clicks, img_display, processed

    if event == cv2.EVENT_LBUTTONDOWN:
        score, brightness = score_bubble(processed, x, y, 12)

        clicks.append((x, y, score, brightness))

        cv2.circle(img_display, (x, y), 12, (0, 255, 0), 2)
        cv2.putText(img_display, f"{score:.3f}", (x-15, y-20),
                   cv2.FONT_HERSHEY_SIMPLEX, 0.4, (0, 255, 0), 1)
        cv2.imshow('Manual Verify', img_display)

        w = img_display.shape[1]
        h = img_display.shape[0]
        x_pct = x / w
        y_pct = y / h

        print(f"Click {len(clicks)}: x={x:3d}px ({x_pct:.5f}), y={y:3d}px ({y_pct:.5f}), score={score:.4f}, brightness={brightness:.1f}")

def main():
    global img_display, processed

    # Load
    img = cv2.imread('debug_warped.jpg')
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    # Preprocess
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    enhanced = clahe.apply(gray)
    processed = cv2.GaussianBlur(enhanced, (3, 3), 0)

    img_display = img.copy()
    w, h = img.shape[1], img.shape[0]

    print(f"Image size: {w}x{h}")
    print("\nINSTRUCTIONS:")
    print("1. Click on Question 1, options A, B, C, D, E in order")
    print("2. The filled bubble for Q1 is B")
    print("3. Press 'q' to quit")
    print("\nStart clicking...\n")

    cv2.namedWindow('Manual Verify')
    cv2.setMouseCallback('Manual Verify', mouse_callback)
    cv2.imshow('Manual Verify', img_display)

    cv2.waitKey(0)
    cv2.destroyAllWindows()

    if len(clicks) >= 5:
        print("\n" + "="*80)
        print("ANALYSIS:")
        print("="*80)

        q1_bubbles = clicks[:5]
        print("\nQuestion 1 bubbles (A-E):")
        opts = ['A', 'B', 'C', 'D', 'E']

        for i, (x, y, score, brightness) in enumerate(q1_bubbles):
            opt = opts[i]
            x_pct = x / w
            filled_marker = " <-- FILLED (B)" if opt == 'B' else ""
            print(f"{opt}: x={x:3d}px ({x_pct:.5f}), score={score:.4f}, brightness={brightness:.1f}{filled_marker}")

        # Calculate first_x and spacing
        first_x = q1_bubbles[0][0]
        spacings = [q1_bubbles[i+1][0] - q1_bubbles[i][0] for i in range(4)]
        avg_spacing = np.mean(spacings)

        first_x_pct = first_x / w
        spacing_pct = avg_spacing / w

        print(f"\nCalculated calibration:")
        print(f"first_option_x_pct = {first_x_pct:.5f}")
        print(f"option_spacing_pct = {spacing_pct:.5f}")

        # Check if B is darkest
        b_score = q1_bubbles[1][2]  # B is index 1
        max_score = max([b[2] for b in q1_bubbles])
        max_idx = [b[2] for b in q1_bubbles].index(max_score)

        print(f"\nB (filled) score: {b_score:.4f}")
        print(f"Darkest bubble: {opts[max_idx]} with score {max_score:.4f}")

        if opts[max_idx] != 'B':
            print(f"\nWARNING: The darkest bubble is {opts[max_idx]}, not B!")
            print("This confirms the filled bubble is NOT the darkest.")

if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""
Automatic bubble position detector.
Analyzes the debug_warped.jpg to find actual filled bubble positions.
"""

import cv2
import numpy as np
import json

def find_filled_bubbles(gray, min_area=80, max_area=800):
    """Find filled bubbles using contour detection."""

    # Apply CLAHE for better contrast
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    enhanced = clahe.apply(gray)

    # Adaptive threshold to find dark regions (bubbles)
    blur = cv2.GaussianBlur(enhanced, (3, 3), 0)
    thresh = cv2.adaptiveThreshold(blur, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                                   cv2.THRESH_BINARY_INV, 15, 4)

    # Find contours
    contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    h, w = gray.shape
    bubbles = []

    # Filter contours to find bubbles
    for cnt in contours:
        area = cv2.contourArea(cnt)

        if min_area < area < max_area:
            x, y, bw, bh = cv2.boundingRect(cnt)

            # Check aspect ratio (bubbles should be roughly circular)
            aspect = bw / bh if bh > 0 else 0
            if 0.6 < aspect < 1.5:
                # Check position (bubbles should be in left third of image)
                if x < w * 0.4:
                    # Calculate center
                    M = cv2.moments(cnt)
                    if M['m00'] > 0:
                        cx = int(M['m10'] / M['m00'])
                        cy = int(M['m01'] / M['m00'])

                        # Check if it's actually filled (darkness check)
                        region = gray[max(0, cy-10):min(h, cy+10),
                                     max(0, cx-10):min(w, cx+10)]
                        mean_val = np.mean(region)

                        if mean_val < 200:  # Dark enough to be filled
                            bubbles.append({
                                'x': cx,
                                'y': cy,
                                'area': area,
                                'darkness': 255 - mean_val
                            })

    return bubbles

def cluster_bubbles_by_row(bubbles, row_tolerance=15):
    """Group bubbles by rows (questions)."""
    if not bubbles:
        return []

    # Sort by Y coordinate
    sorted_bubbles = sorted(bubbles, key=lambda b: b['y'])

    rows = []
    current_row = [sorted_bubbles[0]]

    for bubble in sorted_bubbles[1:]:
        # If Y is close to current row, add to it
        if abs(bubble['y'] - current_row[0]['y']) < row_tolerance:
            current_row.append(bubble)
        else:
            # Start new row
            rows.append(current_row)
            current_row = [bubble]

    # Add last row
    if current_row:
        rows.append(current_row)

    return rows

def analyze_grid(rows, img_width, img_height):
    """Analyze grid structure and provide calibration values."""
    if not rows:
        return None

    print(f"\nDetected {len(rows)} rows of filled bubbles")

    # Analyze first row (Question 1)
    if rows:
        first_row = sorted(rows[0], key=lambda b: b['x'])

        print(f"\nQuestion 1 bubbles (should be at actual filled positions):")
        for i, bubble in enumerate(first_row):
            x_pct = bubble['x'] / img_width
            y_pct = bubble['y'] / img_height
            print(f"  Bubble {i+1}: x={bubble['x']:4d} ({x_pct:.5f}), y={bubble['y']:4d} ({y_pct:.5f})")

        # Calculate horizontal spacing
        if len(first_row) >= 2:
            spacings = []
            for i in range(len(first_row) - 1):
                spacing = first_row[i+1]['x'] - first_row[i]['x']
                spacings.append(spacing)

            avg_spacing = np.mean(spacings)
            avg_spacing_pct = avg_spacing / img_width

            print(f"\nAverage horizontal spacing: {avg_spacing:.1f}px ({avg_spacing_pct:.5f})")
        else:
            avg_spacing = 0
            avg_spacing_pct = 0

        # First bubble position
        first_x = first_row[0]['x']
        first_x_pct = first_x / img_width
        first_y = first_row[0]['y']
        first_y_pct = first_y / img_height

        print("\n" + "="*70)
        print("CALIBRATION VALUES (based on actual filled bubbles):")
        print("="*70)
        print(f"first_option_x_pct = {first_x_pct:.5f}  # First bubble X position")
        print(f"option_spacing_pct = {avg_spacing_pct:.5f}  # Spacing between bubbles")
        print(f"first_row_y_pct = {first_y_pct:.5f}     # First row Y position")

        # Vertical spacing if we have multiple rows
        if len(rows) >= 2:
            second_row = sorted(rows[1], key=lambda b: b['x'])
            row_spacing = second_row[0]['y'] - first_row[0]['y']
            row_spacing_pct = row_spacing / img_height

            print(f"row_spacing_pct = {row_spacing_pct:.5f}      # Spacing between rows")

            # Estimate last row position
            estimated_last_y_pct = first_y_pct + (24 * row_spacing_pct)
            print(f"last_row_y_pct = {estimated_last_y_pct:.5f}      # Estimated last row (Q25)")

        return {
            'first_option_x_pct': first_x_pct,
            'option_spacing_pct': avg_spacing_pct,
            'first_row_y_pct': first_y_pct
        }

def main():
    # Load the warped image
    img = cv2.imread('debug_warped.jpg')
    if img is None:
        print("Error: Cannot load debug_warped.jpg")
        print("Make sure to run this from the backend/python directory")
        return

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    h, w = gray.shape

    print(f"Analyzing image: {w}x{h}")
    print("="*70)

    # Find filled bubbles
    bubbles = find_filled_bubbles(gray)
    print(f"\nFound {len(bubbles)} filled bubble candidates")

    # Group by rows
    rows = cluster_bubbles_by_row(bubbles)

    # Analyze grid
    calibration = analyze_grid(rows, w, h)

    # Create visualization
    debug_img = img.copy()
    colors = [(255, 0, 0), (0, 255, 0), (0, 0, 255), (255, 255, 0), (255, 0, 255)]

    for row_idx, row in enumerate(rows[:10]):  # Show first 10 rows
        color = colors[row_idx % len(colors)]
        for bubble in sorted(row, key=lambda b: b['x']):
            cv2.circle(debug_img, (bubble['x'], bubble['y']), 12, color, 2)
            cv2.putText(debug_img, f"Q{row_idx+1}",
                       (bubble['x']-15, bubble['y']-20),
                       cv2.FONT_HERSHEY_SIMPLEX, 0.3, color, 1)

    # Save debug image
    cv2.imwrite('debug_auto_measure.jpg', debug_img)
    print(f"\nDebug visualization saved as: debug_auto_measure.jpg")

    # Also detect ALL bubbles (filled and unfilled) by looking at the grid structure
    print("\n" + "="*70)
    print("ANALYZING ALL BUBBLE POSITIONS (filled and unfilled):")
    print("="*70)

    # Try to find unfilled bubbles by looking at all circular contours
    # Use a different threshold approach
    blur = cv2.GaussianBlur(gray, (5, 5), 0)

    # Try to find bubble outlines (not just filled ones)
    edges = cv2.Canny(blur, 30, 100)
    kernel = np.ones((3, 3), np.uint8)
    edges = cv2.dilate(edges, kernel, iterations=1)

    contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    all_bubble_candidates = []
    for cnt in contours:
        area = cv2.contourArea(cnt)
        if 50 < area < 1000:
            x, y, bw, bh = cv2.boundingRect(cnt)
            aspect = bw / bh if bh > 0 else 0
            if 0.6 < aspect < 1.5 and x < w * 0.4:
                M = cv2.moments(cnt)
                if M['m00'] > 0:
                    cx = int(M['m10'] / M['m00'])
                    cy = int(M['m01'] / M['m00'])
                    all_bubble_candidates.append((cx, cy))

    # Cluster by rows
    all_candidates_sorted = sorted(all_bubble_candidates, key=lambda p: p[1])

    # Find row 1 bubbles (all 5 options)
    if all_candidates_sorted:
        # Get bubbles in top 100 pixels from the bubble region
        top_bubbles = [b for b in all_candidates_sorted if 250 < b[1] < 320]
        top_bubbles = sorted(top_bubbles, key=lambda b: b[0])

        if len(top_bubbles) >= 5:
            print(f"\nDetected {len(top_bubbles)} bubbles in first row region:")
            print("These should be ALL 5 options (A, B, C, D, E):\n")

            for i, (x, y) in enumerate(top_bubbles[:5]):
                option = chr(ord('A') + i)
                x_pct = x / w
                y_pct = y / h
                print(f"Option {option}: x={x:4d} ({x_pct:.5f}), y={y:4d} ({y_pct:.5f})")

            # Calculate spacing from ALL bubbles (not just filled ones)
            if len(top_bubbles) >= 2:
                spacings = []
                for i in range(min(4, len(top_bubbles)-1)):
                    spacing = top_bubbles[i+1][0] - top_bubbles[i][0]
                    spacings.append(spacing)

                avg_spacing = np.mean(spacings)
                avg_spacing_pct = avg_spacing / w

                first_x = top_bubbles[0][0]
                first_x_pct = first_x / w

                print("\n" + "="*70)
                print("FINAL RECOMMENDED CALIBRATION (based on all bubbles):")
                print("="*70)
                print(f"first_option_x_pct = {first_x_pct:.5f}")
                print(f"option_spacing_pct = {avg_spacing_pct:.5f}")
                print(f"\nReplace these values in omr_processor.py at lines 363-364")

if __name__ == '__main__':
    main()

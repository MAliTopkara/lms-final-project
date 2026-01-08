#!/usr/bin/env python3
"""
Manual bubble position measurement tool.
Click on bubbles to measure their exact positions.
"""

import cv2
import numpy as np

# Global variables for click handling
clicks = []
image_display = None

def mouse_callback(event, x, y, flags, param):
    global clicks, image_display

    if event == cv2.EVENT_LBUTTONDOWN:
        clicks.append((x, y))
        # Draw circle at click position
        cv2.circle(image_display, (x, y), 5, (0, 255, 255), -1)
        cv2.putText(image_display, f"({x},{y})", (x+10, y-10),
                   cv2.FONT_HERSHEY_SIMPLEX, 0.4, (0, 255, 255), 1)
        cv2.imshow('Measure Bubbles', image_display)
        print(f"Click {len(clicks)}: x={x}, y={y}")

def main():
    global image_display

    # Load the warped image
    img = cv2.imread('debug_warped.jpg')
    if img is None:
        print("Error: Cannot load debug_warped.jpg")
        return

    image_display = img.copy()
    h, w = img.shape[:2]

    print(f"Image size: {w}x{h}")
    print("\nInstructions:")
    print("1. Click on the center of each bubble in Question 1 (A, B, C, D, E in order)")
    print("2. Click on Question 2 bubble B (to measure vertical spacing)")
    print("3. Press 'q' to quit and show analysis")
    print("\nStart clicking on bubbles...")

    cv2.namedWindow('Measure Bubbles')
    cv2.setMouseCallback('Measure Bubbles', mouse_callback)
    cv2.imshow('Measure Bubbles', image_display)

    cv2.waitKey(0)
    cv2.destroyAllWindows()

    # Analysis
    if len(clicks) >= 5:
        print("\n" + "="*60)
        print("ANALYSIS - Question 1 Bubbles (A-E):")
        print("="*60)

        q1_bubbles = clicks[:5]
        for i, (x, y) in enumerate(q1_bubbles):
            option = chr(ord('A') + i)
            x_pct = x / w
            y_pct = y / h
            print(f"Option {option}: x={x:4d} ({x_pct:.4f}), y={y:4d} ({y_pct:.4f})")

        # Calculate horizontal spacing
        if len(q1_bubbles) >= 2:
            spacings = []
            for i in range(len(q1_bubbles) - 1):
                spacing = q1_bubbles[i+1][0] - q1_bubbles[i][0]
                spacing_pct = spacing / w
                spacings.append(spacing)
                print(f"\nSpacing {chr(ord('A')+i)} to {chr(ord('A')+i+1)}: {spacing}px ({spacing_pct:.5f})")

            avg_spacing = np.mean(spacings)
            avg_spacing_pct = avg_spacing / w
            print(f"\nAverage horizontal spacing: {avg_spacing:.1f}px ({avg_spacing_pct:.5f})")

        # Recommended calibration
        first_x = q1_bubbles[0][0]
        first_x_pct = first_x / w
        first_y = q1_bubbles[0][1]
        first_y_pct = first_y / h

        print("\n" + "="*60)
        print("RECOMMENDED CALIBRATION VALUES:")
        print("="*60)
        print(f"first_option_x_pct = {first_x_pct:.5f}  # Option A x position")
        print(f"option_spacing_pct = {avg_spacing_pct:.5f}  # Spacing between options")
        print(f"first_row_y_pct = {first_y_pct:.4f}  # First row Y position")

        # Vertical spacing if Question 2 was clicked
        if len(clicks) >= 6:
            q2_bubble = clicks[5]
            row_spacing = q2_bubble[1] - q1_bubbles[1][1]  # Use B column for consistency
            row_spacing_pct = row_spacing / h
            print(f"row_spacing = {row_spacing}px ({row_spacing_pct:.5f}) [measured from Q1-B to Q2-B]")

if __name__ == '__main__':
    main()

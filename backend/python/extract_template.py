#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Template Extractor for LMS OMR Forms
Automatically detects bubble positions from a reference image
"""

import sys
import os
import json
import cv2
import numpy as np

# Encoding fix for Windows
if sys.platform == 'win32':
    import io
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8', errors='replace')


def load_image(path):
    """Load and prepare image."""
    img = cv2.imread(path)
    if img is None:
        raise RuntimeError(f"Cannot read: {path}")
    return img


def order_points(pts):
    """Order corner points: tl, tr, br, bl."""
    pts = np.array(pts, dtype=np.float32)
    rect = np.zeros((4, 2), dtype=np.float32)
    s = pts.sum(axis=1)
    rect[0], rect[2] = pts[np.argmin(s)], pts[np.argmax(s)]
    d = np.diff(pts, axis=1)
    rect[1], rect[3] = pts[np.argmin(d)], pts[np.argmax(d)]
    return rect


def find_corner_markers(gray):
    """Find 4 corner markers (black squares)."""
    _, thresh = cv2.threshold(gray, 80, 255, cv2.THRESH_BINARY_INV)
    contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    h, w = gray.shape
    candidates = []

    for cnt in contours:
        area = cv2.contourArea(cnt)
        if area < 500 or area > 5000:  # Filter by size
            continue

        x, y, bw, bh = cv2.boundingRect(cnt)
        if not (0.7 < bw/bh < 1.4):  # Must be square-ish
            continue

        M = cv2.moments(cnt)
        if M['m00'] == 0:
            continue

        cx, cy = M['m10'] / M['m00'], M['m01'] / M['m00']
        candidates.append((cx, cy, area))

    if len(candidates) < 4:
        return None

    # Sort candidates by position to find corners
    candidates_sorted = sorted(candidates, key=lambda c: c[1])  # Sort by Y
    top_half = candidates_sorted[:max(len(candidates)//2, 2)]
    bottom_half = candidates_sorted[max(len(candidates)//2, 2):]

    if len(top_half) < 2 or len(bottom_half) < 2:
        return None

    top_half = sorted(top_half, key=lambda c: c[0])  # Sort by X
    bottom_half = sorted(bottom_half, key=lambda c: c[0])

    tl = (top_half[0][0], top_half[0][1])
    tr = (top_half[-1][0], top_half[-1][1])
    bl = (bottom_half[0][0], bottom_half[0][1])
    br = (bottom_half[-1][0], bottom_half[-1][1])

    return {'tl': tl, 'tr': tr, 'bl': bl, 'br': br}


def warp_to_standard(img, corners, target_w=800, target_h=1100):
    """Warp image using corner markers."""
    src = np.array([
        corners['tl'],
        corners['tr'],
        corners['br'],
        corners['bl']
    ], dtype=np.float32)

    margin = 30
    dst = np.array([
        [margin, margin],
        [target_w - margin, margin],
        [target_w - margin, target_h - margin],
        [margin, target_h - margin]
    ], dtype=np.float32)

    M = cv2.getPerspectiveTransform(src, dst)
    warped = cv2.warpPerspective(img, M, (target_w, target_h))
    return warped


def detect_circles_hough(gray, debug_path=None):
    """Detect circles using Hough Circle Transform (inspired by worker.py)."""
    h, w = gray.shape

    # Downscale for faster processing
    scale = 1200 / w if w > 1200 else 1.0
    if scale < 1.0:
        small = cv2.resize(gray, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
    else:
        small = gray

    # Apply Gaussian blur
    blurred = cv2.GaussianBlur(small, (5, 5), 0)

    # Hough Circle Detection
    circles = cv2.HoughCircles(
        blurred,
        cv2.HOUGH_GRADIENT,
        dp=1.2,
        minDist=20,
        param1=120,
        param2=25,
        minRadius=8,
        maxRadius=16
    )

    if circles is None:
        return []

    # Scale back to original size
    circles_scaled = []
    for cx, cy, r in circles[0]:
        circles_scaled.append((cx / scale, cy / scale, r / scale))

    # Debug visualization
    if debug_path:
        debug_img = cv2.cvtColor(gray, cv2.COLOR_GRAY2BGR)
        for cx, cy, r in circles_scaled:
            cv2.circle(debug_img, (int(cx), int(cy)), int(r), (0, 255, 0), 2)
        cv2.imwrite(debug_path, debug_img)

    return circles_scaled


def cluster_1d(values, tolerance):
    """Cluster 1D values (inspired by worker.py)."""
    if not values:
        return []

    sorted_vals = np.sort(values)
    clusters = [[sorted_vals[0]]]

    for v in sorted_vals[1:]:
        if v - clusters[-1][-1] < tolerance:
            clusters[-1].append(v)
        else:
            clusters.append([v])

    return [np.mean(c) for c in clusters]


def extract_bubble_grid(circles, num_questions=20, num_options=5):
    """Extract bubble grid from detected circles."""
    if len(circles) < 20:
        raise RuntimeError(f"Too few circles detected: {len(circles)}")

    # Extract coordinates and radii
    x_vals = [c[0] for c in circles]
    y_vals = [c[1] for c in circles]
    r_vals = [c[2] for c in circles]

    median_radius = np.median(r_vals)

    # Cluster X coordinates (columns)
    x_tolerance = median_radius * 1.5
    x_clusters = cluster_1d(x_vals, x_tolerance)

    if len(x_clusters) < num_options:
        raise RuntimeError(f"Expected {num_options} columns, found {len(x_clusters)}")

    # Take the most populated clusters
    cluster_support = []
    for xc in x_clusters:
        count = sum(1 for c in circles if abs(c[0] - xc) < x_tolerance)
        cluster_support.append((xc, count))

    cluster_support.sort(key=lambda x: x[1], reverse=True)
    x_centers = sorted([cs[0] for cs in cluster_support[:num_options]])

    # Cluster Y coordinates (rows)
    y_tolerance = median_radius * 1.2
    y_clusters = cluster_1d(y_vals, y_tolerance)

    if len(y_clusters) < num_questions:
        print(f"Warning: Expected {num_questions} rows, found {len(y_clusters)}")
        # Interpolate missing rows
        if len(y_clusters) >= 2:
            y_top = min(y_clusters)
            y_bottom = max(y_clusters)
            step = (y_bottom - y_top) / (num_questions - 1)
            y_centers = [y_top + i * step for i in range(num_questions)]
        else:
            raise RuntimeError("Too few rows detected")
    else:
        # Use detected clusters
        y_centers = sorted(y_clusters)[:num_questions]

    return {
        'x_centers': [float(x) for x in x_centers],
        'y_centers': [float(y) for y in y_centers],
        'radius': float(median_radius)
    }


def extract_template(image_path, output_path, debug_dir=None):
    """Extract template from reference image."""
    print(f"Loading image: {image_path}")
    img = load_image(image_path)

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    # Find corner markers
    print("Finding corner markers...")
    corners = find_corner_markers(gray)
    if not corners:
        raise RuntimeError("Could not find 4 corner markers")

    print(f"Corner markers found: {corners}")

    # Warp to standard size
    print("Warping image...")
    warped = warp_to_standard(img, corners, target_w=800, target_h=1100)
    gray_warped = cv2.cvtColor(warped, cv2.COLOR_BGR2GRAY)

    if debug_dir:
        os.makedirs(debug_dir, exist_ok=True)
        cv2.imwrite(os.path.join(debug_dir, 'warped.jpg'), warped)

    # Detect circles
    print("Detecting bubbles with Hough Circle Transform...")
    debug_circles_path = os.path.join(debug_dir, 'circles_detected.jpg') if debug_dir else None
    circles = detect_circles_hough(gray_warped, debug_circles_path)
    print(f"Detected {len(circles)} circles")

    # Extract grid
    print("Extracting bubble grid...")
    grid = extract_bubble_grid(circles, num_questions=20, num_options=5)

    print(f"Grid extracted:")
    print(f"  X centers: {grid['x_centers']}")
    print(f"  Y centers (first 5): {grid['y_centers'][:5]}")
    print(f"  Median radius: {grid['radius']}")

    # Create template
    template = {
        'key': 'lms_omr_auto_extracted',
        'version': '1.0',
        'extracted_from': os.path.basename(image_path),
        'config': {
            'page': {
                'width': 800,
                'height': 1100
            },
            'choices': ['A', 'B', 'C', 'D', 'E'],
            'num_questions': 20,
            'grid': grid
        }
    }

    # Save template
    with open(output_path, 'w', encoding='utf-8') as f:
        json.dump(template, f, indent=2, ensure_ascii=False)

    print(f"\nTemplate saved to: {output_path}")

    # Create visualization
    if debug_dir:
        viz = warped.copy()
        for y_idx, y in enumerate(grid['y_centers']):
            for x_idx, x in enumerate(grid['x_centers']):
                color = (0, 255, 0)  # Green
                cv2.circle(viz, (int(x), int(y)), int(grid['radius']), color, 2)

                # Label first row
                if y_idx == 0:
                    choice = ['A', 'B', 'C', 'D', 'E'][x_idx]
                    cv2.putText(viz, choice, (int(x) - 5, int(y) - 20),
                              cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 0, 0), 2)

                # Label first column
                if x_idx == 0:
                    cv2.putText(viz, str(y_idx + 1), (int(x) - 40, int(y) + 5),
                              cv2.FONT_HERSHEY_SIMPLEX, 0.4, (255, 0, 0), 1)

        cv2.imwrite(os.path.join(debug_dir, 'template_grid.jpg'), viz)
        print(f"Visualization saved to: {os.path.join(debug_dir, 'template_grid.jpg')}")

    return template


if __name__ == '__main__':
    if len(sys.argv) < 3:
        print("Usage: python extract_template.py <input_image> <output_template.json> [debug_dir]")
        sys.exit(1)

    input_path = sys.argv[1]
    output_path = sys.argv[2]
    debug_dir = sys.argv[3] if len(sys.argv) > 3 else None

    try:
        extract_template(input_path, output_path, debug_dir)
        print("\n✅ Template extraction successful!")
    except Exception as e:
        print(f"\n❌ Error: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)

#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
OMR Processor v6 - Simple Threshold Detection (Reverted)
Specifically tuned for LMS Custom Form (25 questions, 5 options A-E)

Reverted from v7 complex algorithm which was TOO STRICT.
This version uses:
- Simple 3-criterion detection (score threshold, z-score, delta)
- ABSOLUTE_MIN_THRESHOLD = 0.12 (lowered for sensitivity)
- Debug logging for troubleshooting
- NO complex statistical analysis (gap_ratio, CV, row-normalization)

Features:
- Robust corner marker detection with multiple strategies
- Adaptive thresholding for various lighting conditions
- Precise bubble grid calibration
- Mobile photo handling (screen glare, perspective distortion)
"""

import sys
import os
import json
import time
import cv2
import numpy as np

# Fix stdout/stderr for Windows encoding issues
if sys.platform == 'win32':
    import io
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8', errors='replace')

# Simple threshold - lowered from 0.15 to detect fainter marks
ABSOLUTE_MIN_THRESHOLD = 0.12


def load_image(path):
    """Load image from file path."""
    img = cv2.imread(path)
    if img is None:
        raise RuntimeError(f"Cannot read image: {path}")
    return img


def order_points(pts):
    """Order points: tl, tr, br, bl."""
    pts = np.array(pts, dtype=np.float32)
    rect = np.zeros((4, 2), dtype=np.float32)
    s = pts.sum(axis=1)
    rect[0], rect[2] = pts[np.argmin(s)], pts[np.argmax(s)]
    d = np.diff(pts, axis=1)
    rect[1], rect[3] = pts[np.argmin(d)], pts[np.argmax(d)]
    return rect


def rough_page_warp(img, target_w=800, target_h=1100):
    """Detect document page and warp to standard size."""
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY) if len(img.shape) == 3 else img

    # Blur and edge detection
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    edges = cv2.Canny(blurred, 30, 100)

    # Dilate to close gaps
    kernel = np.ones((5, 5), np.uint8)
    edges = cv2.dilate(edges, kernel, iterations=2)

    # Find contours
    contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    if not contours:
        return img, False

    page_corners = None
    img_area = img.shape[0] * img.shape[1]

    # Check largest contours
    for cnt in sorted(contours, key=cv2.contourArea, reverse=True)[:10]:
        p = cv2.arcLength(cnt, True)
        approx = cv2.approxPolyDP(cnt, 0.02 * p, True)

        # If 4 corners and reasonable size (at least 15% of image)
        area = cv2.contourArea(cnt)
        if len(approx) == 4 and area > img_area * 0.15:
            page_corners = approx.reshape(4, 2)
            break

    if page_corners is None:
        return img, False

    # Warp
    rect = order_points(page_corners)
    dst = np.array([
        [0, 0],
        [target_w, 0],
        [target_w, target_h],
        [0, target_h]
    ], dtype=np.float32)

    M = cv2.getPerspectiveTransform(rect, dst)
    warped = cv2.warpPerspective(img, M, (target_w, target_h))

    return warped, True


def find_corner_markers(gray, debug=False):
    """
    Find the four corner markers using multiple detection strategies.
    The markers are solid black squares at each corner of the form.
    """
    h, w = gray.shape

    # Strategy 1: Adaptive threshold with contour detection
    blur = cv2.GaussianBlur(gray, (5, 5), 0)

    # Try multiple adaptive threshold parameters
    for block_size in [15, 21, 11, 25]:
        for c_val in [4, 6, 8, 2]:
            thresh = cv2.adaptiveThreshold(blur, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                                         cv2.THRESH_BINARY_INV, block_size, c_val)

            # Find contours
            contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

            candidates = []

            # Expected marker size: roughly 1-4% of image width/height
            min_size = min(h, w) * 0.008
            max_size = min(h, w) * 0.06
            min_area = min_size * min_size
            max_area = max_size * max_size

            for cnt in contours:
                area = cv2.contourArea(cnt)
                if min_area < area < max_area:
                    x, y, bw, bh = cv2.boundingRect(cnt)
                    aspect = bw / bh if bh > 0 else 0

                    # Square-ish shape (aspect ratio 0.5 to 2.0)
                    if 0.5 < aspect < 2.0:
                        # Check fill ratio (marker should be mostly solid)
                        fill_ratio = area / (bw * bh) if (bw * bh) > 0 else 0
                        if fill_ratio > 0.5:
                            cx = x + bw // 2
                            cy = y + bh // 2
                            candidates.append((cx, cy, area, fill_ratio))

            if len(candidates) >= 4:
                corners = extract_corner_markers(candidates, w, h)
                if corners:
                    return corners

    # Strategy 2: Simple binary threshold
    for thresh_val in [60, 80, 100, 50, 120]:
        _, binary = cv2.threshold(blur, thresh_val, 255, cv2.THRESH_BINARY_INV)
        contours, _ = cv2.findContours(binary, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

        candidates = []
        min_size = min(h, w) * 0.008
        max_size = min(h, w) * 0.06
        min_area = min_size * min_size
        max_area = max_size * max_size

        for cnt in contours:
            area = cv2.contourArea(cnt)
            if min_area < area < max_area:
                x, y, bw, bh = cv2.boundingRect(cnt)
                aspect = bw / bh if bh > 0 else 0
                if 0.5 < aspect < 2.0:
                    fill_ratio = area / (bw * bh) if (bw * bh) > 0 else 0
                    if fill_ratio > 0.5:
                        cx = x + bw // 2
                        cy = y + bh // 2
                        candidates.append((cx, cy, area, fill_ratio))

        if len(candidates) >= 4:
            corners = extract_corner_markers(candidates, w, h)
            if corners:
                return corners

    return None


def extract_corner_markers(candidates, w, h):
    """Extract the 4 corner markers from candidates."""
    if len(candidates) < 4:
        return None

    # Define corner regions (corners are in outer 25% of each edge)
    margin = 0.25

    tl_candidates = [(c[0], c[1]) for c in candidates if c[0] < w * margin and c[1] < h * margin]
    tr_candidates = [(c[0], c[1]) for c in candidates if c[0] > w * (1 - margin) and c[1] < h * margin]
    bl_candidates = [(c[0], c[1]) for c in candidates if c[0] < w * margin and c[1] > h * (1 - margin)]
    br_candidates = [(c[0], c[1]) for c in candidates if c[0] > w * (1 - margin) and c[1] > h * (1 - margin)]

    # Check if we have at least one candidate in each corner
    if not (tl_candidates and tr_candidates and bl_candidates and br_candidates):
        # Fallback: sort candidates by position and pick corners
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
    else:
        # Pick the most corner-like candidate from each region
        tl = min(tl_candidates, key=lambda c: c[0] + c[1])
        tr = min(tr_candidates, key=lambda c: -c[0] + c[1])
        bl = min(bl_candidates, key=lambda c: c[0] - c[1])
        br = min(br_candidates, key=lambda c: -c[0] - c[1])

    return {
        'tl': tl,
        'tr': tr,
        'bl': bl,
        'br': br
    }


def warp_to_standard(img, corners, target_w=800, target_h=1100):
    """Warp image to standard size using corner markers."""
    src = np.array([
        corners['tl'],
        corners['tr'],
        corners['br'],
        corners['bl']
    ], dtype=np.float32)

    # Margin: where markers will end up in target image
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


def preprocess_for_bubbles(gray):
    """
    Preprocess grayscale image for bubble detection.
    Use simpler preprocessing that preserves filled bubble darkness.
    """
    # Just apply light Gaussian blur to reduce noise
    blurred = cv2.GaussianBlur(gray, (3, 3), 0)
    return blurred


def detect_circles_hough(gray, debug_path=None):
    """
    Detect circles using Hough Circle Transform.
    Adapted from worker.py for dynamic bubble detection.
    """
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

    return circles_scaled


def cluster_1d(values, tolerance):
    """
    Cluster 1D values.
    Adapted from worker.py for grid extraction.
    """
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


def extract_bubble_grid_dynamic(circles, num_questions=20, num_options=5):
    """
    Extract bubble grid from detected circles dynamically.
    This makes the system robust to perspective variations.
    """
    if len(circles) < 20:
        # Not enough circles - return None to fall back to template
        return None

    # Extract coordinates and radii
    x_vals = [c[0] for c in circles]
    y_vals = [c[1] for c in circles]
    r_vals = [c[2] for c in circles]

    median_radius = np.median(r_vals)

    # Cluster X coordinates (columns)
    x_tolerance = median_radius * 1.5
    x_clusters = cluster_1d(x_vals, x_tolerance)

    if len(x_clusters) < num_options:
        # Not enough columns detected
        return None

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

    # Filter out header row if present (large gap between first and second row)
    if len(y_clusters) >= 2:
        sorted_y = sorted(y_clusters)
        gap_threshold = median_radius * 4  # If gap > 4x radius, likely a header row
        first_gap = sorted_y[1] - sorted_y[0]

        if first_gap > gap_threshold:
            # Remove first cluster (header row)
            y_clusters = sorted_y[1:]
        else:
            y_clusters = sorted_y

    if len(y_clusters) < num_questions:
        # Interpolate missing rows
        if len(y_clusters) >= 2:
            y_top = min(y_clusters)
            y_bottom = max(y_clusters)
            step = (y_bottom - y_top) / (num_questions - 1)
            y_centers = [y_top + i * step for i in range(num_questions)]
        else:
            return None
    else:
        # Use detected clusters
        y_centers = sorted(y_clusters)[:num_questions]

    return {
        'x_centers': x_centers,
        'y_centers': y_centers,
        'radius': float(median_radius),
        'source': 'dynamic_detection'
    }


def score_bubble(gray, x, y, radius=12):
    """
    Score how dark/filled a circular bubble region is.
    Returns score 0-1 (higher = more filled/darker).

    Uses multiple metrics for robustness.
    """
    h, w = gray.shape
    x, y, r = int(x), int(y), int(radius)

    # Bounds check
    x1, x2 = max(0, x - r), min(w, x + r)
    y1, y2 = max(0, y - r), min(h, y + r)

    if x2 <= x1 or y2 <= y1:
        return 0.0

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
        return 0.0

    # Method 1: Mean darkness (inverted so darker = higher score)
    mean_val = np.mean(circle_pixels)
    darkness_score = (255 - mean_val) / 255.0

    # Method 2: Percentage of dark pixels (below threshold)
    dark_threshold = 150
    dark_count = np.sum(circle_pixels < dark_threshold)
    dark_ratio = dark_count / len(circle_pixels)

    # Method 3: Standard deviation (filled bubbles have lower std)
    std_val = np.std(circle_pixels)
    uniformity = 1 - min(std_val / 80.0, 1.0)  # Normalize

    # Combined score with weights
    combined_score = darkness_score * 0.5 + dark_ratio * 0.4 + uniformity * 0.1

    return combined_score


def detect_bubbles(gray, config, debug_img=None):
    """
    Detect and score all bubbles in the form.

    Grid layout calibrated for LMS 25-question form:
    - Questions 1-25 in single column
    - 5 options (A-E) per question
    - Bubbles positioned in left portion of form after warping

    Args:
        gray: Grayscale image
        config: Configuration dict
        debug_img: Optional color image for debug visualization

    SIMPLE ALGORITHM (v6 reverted):
    - Score all bubbles
    - Select the highest scoring bubble if it passes 3 criteria:
      1. Score >= ABSOLUTE_MIN_THRESHOLD (0.12)
      2. Delta (gap to second) >= 0.02
      3. Z-score >= 1.5
    """
    h, w = gray.shape
    question_count = config.get('question_count', 25)
    options = config.get('options', ['A', 'B', 'C', 'D', 'E'])
    options_count = len(options)

    # Preprocess for better bubble detection
    processed = preprocess_for_bubbles(gray)

    # Try dynamic detection first
    print("Attempting dynamic bubble detection with Hough Circles...", file=sys.stderr)
    circles = detect_circles_hough(processed)
    print(f"Detected {len(circles)} circles", file=sys.stderr)

    dynamic_grid = extract_bubble_grid_dynamic(circles, num_questions=question_count, num_options=options_count)

    if dynamic_grid:
        # Use dynamically detected grid
        print(f"Using DYNAMIC grid (source: {dynamic_grid.get('source')})", file=sys.stderr)
        x_centers = dynamic_grid['x_centers']
        y_centers = dynamic_grid['y_centers']
        bubble_radius = int(dynamic_grid['radius'])
        grid_source = 'dynamic'
    else:
        # Fallback to template (20 questions from generated form)
        print("Dynamic detection failed, falling back to TEMPLATE grid", file=sys.stderr)
        template_x_centers = [80, 120, 160, 200, 240]
        template_y_centers = [
            200, 235, 270, 305, 340, 375, 410, 445, 480, 515,
            550, 585, 620, 655, 690, 725, 760, 795, 830, 865
        ]
        x_centers = template_x_centers[:options_count]
        y_centers = template_y_centers[:question_count]
        bubble_radius = int(w * (9.08 / 800))
        grid_source = 'template'

    bubbles = []
    answered = 0
    debug_mode = os.environ.get('OMR_DEBUG', '0') == '1'

    # Simple detection thresholds
    MIN_SCORE = ABSOLUTE_MIN_THRESHOLD  # 0.12
    MIN_DELTA = 0.02  # Minimum gap between best and second best
    MIN_Z_SCORE = 1.5  # Minimum z-score for selection

    for q in range(question_count):
        row_y = int(y_centers[q])
        scores = []
        coords = []

        for i, opt in enumerate(options[:options_count]):
            col_x = int(x_centers[i])
            score = score_bubble(processed, col_x, row_y, bubble_radius)
            scores.append(score)
            coords.append((col_x, row_y))

        opts_data = []
        for i, opt in enumerate(options[:options_count]):
            opts_data.append({
                'option': opt,
                'filled': False,
                'confidence': round(scores[i], 4),
                'position': {'x': coords[i][0], 'y': coords[i][1]}
            })

        # Simple selection logic
        selected = None

        if scores:
            scores_arr = np.array(scores)
            max_score = np.max(scores_arr)
            max_idx = int(np.argmax(scores_arr))

            # Calculate statistics
            sorted_scores = np.sort(scores_arr)[::-1]
            second_best = sorted_scores[1] if len(sorted_scores) > 1 else 0
            delta = max_score - second_best

            row_mean = np.mean(scores_arr)
            row_std = np.std(scores_arr) + 1e-6
            z_score = (max_score - row_mean) / row_std

            if debug_mode:
                print(f"[DEBUG] Q{q+1}: scores={[f'{s:.3f}' for s in scores]}", file=sys.stderr)
                print(f"[DEBUG] Q{q+1}: max={max_score:.3f}, second={second_best:.3f}, "
                      f"delta={delta:.3f}, z={z_score:.2f}", file=sys.stderr)

            # Simple 3-criterion check
            crit1 = max_score >= MIN_SCORE  # Absolute threshold
            crit2 = delta >= MIN_DELTA  # Gap to second
            crit3 = z_score >= MIN_Z_SCORE  # Statistical significance

            if debug_mode:
                print(f"[DEBUG] Q{q+1}: crit1(score>={MIN_SCORE})={crit1}, "
                      f"crit2(delta>={MIN_DELTA})={crit2}, "
                      f"crit3(z>={MIN_Z_SCORE})={crit3}", file=sys.stderr)

            if crit1 and crit2 and crit3:
                selected = options[max_idx]
                opts_data[max_idx]['filled'] = True
                answered += 1
                if debug_mode:
                    print(f"[DEBUG] Q{q+1}: SELECTED {selected}", file=sys.stderr)
            else:
                if debug_mode:
                    reasons = []
                    if not crit1:
                        reasons.append(f"score {max_score:.3f} < {MIN_SCORE}")
                    if not crit2:
                        reasons.append(f"delta {delta:.3f} < {MIN_DELTA}")
                    if not crit3:
                        reasons.append(f"z {z_score:.2f} < {MIN_Z_SCORE}")
                    print(f"[DEBUG] Q{q+1}: NO SELECTION - {'; '.join(reasons)}", file=sys.stderr)

        bubbles.append({
            'questionNumber': q + 1,
            'selectedOption': selected,
            'options': opts_data
        })

        # Debug visualization
        if debug_img is not None:
            for i, opt_data in enumerate(opts_data):
                cx = opt_data['position']['x']
                cy = opt_data['position']['y']
                color = (0, 255, 0) if opt_data['filled'] else (0, 0, 255)  # Green if filled, red otherwise
                cv2.circle(debug_img, (cx, cy), bubble_radius, color, 2)
                # Add score text
                score_text = f"{opt_data['confidence']:.2f}"
                cv2.putText(debug_img, score_text, (cx-12, cy-15),
                           cv2.FONT_HERSHEY_SIMPLEX, 0.3, color, 1)

    return bubbles, answered


def process_form(img, config):
    """
    Main processing function for OMR form.

    Steps:
    1. Rough page warp (detect document boundaries)
    2. Corner marker detection
    3. Precise perspective correction
    4. Bubble detection and scoring
    """
    start_time = time.time()

    question_count = config.get('question_count', 25)
    options = config.get('options', ['A', 'B', 'C', 'D', 'E'])

    h_orig, w_orig = img.shape[:2]

    # Target dimensions for processing
    target_w = 800
    target_h = 1100

    # Step 1: Rough document detection and warp
    work_img, page_detected = rough_page_warp(img, target_w, target_h)

    # If rough warp failed, resize to target dimensions
    if not page_detected:
        h, w = img.shape[:2]
        # Maintain aspect ratio, fit within target
        scale = min(target_w / w, target_h / h)
        new_w = int(w * scale)
        new_h = int(h * scale)
        work_img = cv2.resize(img, (new_w, new_h))
        # Pad to target size
        pad_w = (target_w - new_w) // 2
        pad_h = (target_h - new_h) // 2
        padded = np.ones((target_h, target_w, 3), dtype=np.uint8) * 255
        padded[pad_h:pad_h+new_h, pad_w:pad_w+new_w] = work_img
        work_img = padded

    # Step 2: Corner marker detection
    gray = cv2.cvtColor(work_img, cv2.COLOR_BGR2GRAY) if len(work_img.shape) == 3 else work_img
    corners = find_corner_markers(gray)

    corner_markers_found = corners is not None

    # Step 3: Perspective correction using corner markers
    if corners:
        final_img = warp_to_standard(work_img, corners, target_w, target_h)
    else:
        final_img = work_img

    # Step 4: Prepare grayscale for bubble detection
    gray_final = cv2.cvtColor(final_img, cv2.COLOR_BGR2GRAY) if len(final_img.shape) == 3 else final_img

    # Debug: Save warped image
    try:
        debug_dir = os.path.dirname(os.path.abspath(__file__))
        debug_path = os.path.join(debug_dir, 'debug_warped.jpg')
        cv2.imwrite(debug_path, final_img)
    except:
        pass

    # Step 5: Detect bubbles (with debug visualization)
    h, w = gray_final.shape
    debug_img = final_img.copy() if len(final_img.shape) == 3 else cv2.cvtColor(final_img, cv2.COLOR_GRAY2BGR)
    bubbles, answered = detect_bubbles(gray_final, config, debug_img)

    # Save debug image with bubble positions marked
    try:
        debug_dir = os.path.dirname(os.path.abspath(__file__))
        debug_bubbles_path = os.path.join(debug_dir, 'debug_bubbles.jpg')
        cv2.imwrite(debug_bubbles_path, debug_img)
    except:
        pass

    processing_time = int((time.time() - start_time) * 1000)

    # Prepare corner data for response
    corner_data = None
    if corners:
        corner_data = {
            'tl': {'x': int(corners['tl'][0]), 'y': int(corners['tl'][1])},
            'tr': {'x': int(corners['tr'][0]), 'y': int(corners['tr'][1])},
            'bl': {'x': int(corners['bl'][0]), 'y': int(corners['bl'][1])},
            'br': {'x': int(corners['br'][0]), 'y': int(corners['br'][1])}
        }

    return {
        'success': True,
        'formDetected': page_detected,
        'cornerMarkersFound': corner_markers_found,
        'corners': corner_data,
        'bubbles': bubbles,
        'totalQuestions': question_count,
        'answeredQuestions': answered,
        'emptyQuestions': question_count - answered,
        'processingTime': processing_time,
        'imageSize': f'{w}x{h}',
        'originalImageSize': f'{w_orig}x{h_orig}'
    }


def main():
    """CLI entry point."""
    if len(sys.argv) < 2:
        print(json.dumps({
            'success': False,
            'error': 'Usage: python omr_processor.py <image_path> [config_json]'
        }))
        sys.exit(1)

    img_path = sys.argv[1]

    # Parse config
    config = {
        'question_count': 20,
        'options': ['A', 'B', 'C', 'D', 'E']
    }

    if len(sys.argv) >= 3:
        try:
            user_config = json.loads(sys.argv[2])
            config.update(user_config)
        except:
            pass

    try:
        img = load_image(img_path)
        result = process_form(img, config)
        print(json.dumps(result, ensure_ascii=False))
    except Exception as e:
        print(json.dumps({
            'success': False,
            'error': str(e)
        }))
        sys.exit(1)


if __name__ == '__main__':
    main()

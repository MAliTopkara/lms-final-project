#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Simple OMR Processor - Direct bubble detection without complex grid
Designed for mobile camera photos
"""

import sys
import os
import json
import time
import cv2
import numpy as np

if sys.platform == 'win32':
    import io
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8', errors='replace')


def load_image(path):
    img = cv2.imread(path)
    if img is None:
        raise RuntimeError(f"Cannot read image: {path}")
    return img


def detect_filled_bubbles(gray, output_dir=None):
    """Detect filled bubbles using adaptive threshold and contour analysis."""
    # Adaptive threshold to handle lighting variations
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    thresh = cv2.adaptiveThreshold(
        blurred, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, 
        cv2.THRESH_BINARY_INV, 21, 8
    )
    
    # Find contours
    contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    
    filled_bubbles = []
    h, w = gray.shape
    
    for cnt in contours:
        area = cv2.contourArea(cnt)
        # Filter by area (bubbles should be a certain size)
        if area < 100 or area > 3000:
            continue
        
        # Check circularity
        perimeter = cv2.arcLength(cnt, True)
        if perimeter == 0:
            continue
        circularity = 4 * np.pi * area / (perimeter * perimeter)
        if circularity < 0.5:  # Not circular enough
            continue
        
        # Get bounding rect
        x, y, bw, bh = cv2.boundingRect(cnt)
        
        # Check aspect ratio (should be roughly square)
        aspect = bw / bh if bh > 0 else 0
        if aspect < 0.6 or aspect > 1.6:
            continue
        
        # Get center
        M = cv2.moments(cnt)
        if M['m00'] == 0:
            continue
        cx = int(M['m10'] / M['m00'])
        cy = int(M['m01'] / M['m00'])
        
        # Calculate fill ratio (how dark the bubble is)
        mask = np.zeros(gray.shape, dtype=np.uint8)
        cv2.drawContours(mask, [cnt], -1, 255, -1)
        mean_val = cv2.mean(gray, mask=mask)[0]
        
        # Background mean (around the bubble)
        bg_mask = np.zeros(gray.shape, dtype=np.uint8)
        cv2.circle(bg_mask, (cx, cy), int(np.sqrt(area/np.pi) * 1.5), 255, 3)
        bg_mean = cv2.mean(gray, mask=bg_mask)[0] if bg_mask.sum() > 0 else 200
        
        fill_score = (bg_mean - mean_val) / 255.0 if bg_mean > mean_val else 0
        
        if fill_score > 0.08:  # Consider it filled
            filled_bubbles.append({
                'x': cx,
                'y': cy,
                'area': area,
                'score': fill_score,
                'radius': int(np.sqrt(area / np.pi))
            })
    
    return filled_bubbles


def assign_to_questions(bubbles, img_shape, question_count=25, options=['A', 'B', 'C', 'D', 'E']):
    """Assign detected bubbles to question numbers based on position."""
    if not bubbles:
        return []
    
    h, w = img_shape[:2]
    
    # Filter to answer area (right side of image, first column of answers)
    # Typically answers are in the right 50% of the form
    answer_bubbles = [b for b in bubbles if b['x'] > w * 0.35]
    
    if not answer_bubbles:
        return []
    
    # Sort by Y (row) then X (column)
    answer_bubbles.sort(key=lambda b: (b['y'], b['x']))
    
    # Cluster bubbles by Y position (rows = questions)
    rows = []
    current_row = [answer_bubbles[0]]
    y_tolerance = 25  # Pixels tolerance for same row
    
    for b in answer_bubbles[1:]:
        if abs(b['y'] - current_row[0]['y']) < y_tolerance:
            current_row.append(b)
        else:
            rows.append(current_row)
            current_row = [b]
    rows.append(current_row)
    
    # Sort bubbles in each row by X
    for row in rows:
        row.sort(key=lambda b: b['x'])
    
    # Filter rows that look like answer rows (should have multiple bubbles in a line)
    # Sort rows by Y position
    rows.sort(key=lambda r: r[0]['y'])
    
    # Build results
    results = []
    for q_num in range(1, question_count + 1):
        result = {
            'questionNumber': q_num,
            'selectedOption': None,
            'options': []
        }
        
        if q_num - 1 < len(rows):
            row = rows[q_num - 1]
            # Find the bubble with highest score in this row
            if row:
                best = max(row, key=lambda b: b['score'])
                # Assign option based on X position
                row.sort(key=lambda b: b['x'])
                idx = row.index(best) if best in row else 0
                if idx < len(options):
                    result['selectedOption'] = options[idx]
                
                for i, b in enumerate(row[:len(options)]):
                    result['options'].append({
                        'option': options[i] if i < len(options) else '?',
                        'filled': b == best,
                        'confidence': b['score'],
                        'position': {'x': b['x'], 'y': b['y']}
                    })
        
        results.append(result)
    
    return results


def process_omr(img, config):
    """Main processing function."""
    start_time = time.time()
    
    question_count = config.get('question_count', 25)
    options_count = config.get('options_per_question', 5)
    options = config.get('options', ['A', 'B', 'C', 'D', 'E'])[:options_count]
    
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY) if len(img.shape) == 3 else img
    
    # Detect filled bubbles
    filled_bubbles = detect_filled_bubbles(gray)
    
    if len(filled_bubbles) < 5:
        return {
            'success': False,
            'formDetected': False,
            'error': f'Too few bubbles detected: {len(filled_bubbles)}'
        }
    
    # Assign to questions
    bubbles = assign_to_questions(filled_bubbles, img.shape, question_count, options)
    
    # Count answered
    answered = sum(1 for b in bubbles if b['selectedOption'] is not None)
    empty = question_count - answered
    
    return {
        'success': True,
        'formDetected': True,
        'corners': None,
        'bubbles': bubbles,
        'totalQuestions': question_count,
        'answeredQuestions': answered,
        'emptyQuestions': empty,
        'processingTime': int((time.time() - start_time) * 1000),
        'bubblesDetected': len(filled_bubbles)
    }


def main():
    if len(sys.argv) < 2:
        print(json.dumps({'success': False, 'error': 'Usage: python omr_simple.py <image> [config_json]'}))
        sys.exit(1)
    
    image_path = sys.argv[1]
    config = {}
    if len(sys.argv) >= 3:
        try:
            config = json.loads(sys.argv[2])
        except:
            pass
    
    try:
        img = load_image(image_path)
        result = process_omr(img, config)
        print(json.dumps(result, ensure_ascii=False))
    except Exception as e:
        print(json.dumps({'success': False, 'error': str(e)}))
        sys.exit(1)


if __name__ == '__main__':
    main()

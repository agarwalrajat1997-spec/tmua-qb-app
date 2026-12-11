-- Reviewed diagram corrections for 37 ESAT and 16 TMUA entries.
-- Run after the new public plots are available. Keep answer keys, IDs, illustrated
-- source archives and student history intact. The ESAT trigger archives each revision.
DO $fix$
DECLARE
  batch jsonb := $records$[
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0186-A3F48611",
    "answer": "D",
    "fingerprint": "9a11b0ac8bfc6b33a764e0abd9ebcd92",
    "changes": {
      "prompt_html": "<p>The graph of \\(f\\) is shown below. If \\(\\int_{1}^{3} f(x)\\,dx = 2.3\\) and \\(F'(x)=f(x)\\), then \\(F(3)-F(0)=\\)</p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/f43c1790-89be-4da1-8d20-a3bafb14f775.png\" alt=\"graph of f\" style=\"max-width: 420px; width: 100%; height: auto; display: block; margin: 14px auto;\" /></p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0187-D1214171",
    "answer": "A",
    "fingerprint": "8589e0bc019e9e0b4e3a060df179c465",
    "changes": {
      "prompt_html": "<p>The graphs of the derivatives of the functions \\(f\\), \\(g\\), and \\(h\\) are shown below. Which of the functions \\(f\\), \\(g\\), or \\(h\\) have a relative maximum on the open interval \\(a&lt;x&lt;b\\)?</p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/c9a7b4c2-db0f-429e-a0b1-9766cb9e775a.png\" alt=\"graphs of derivatives\" style=\"max-width: 620px; width: 100%; height: auto; display: block; margin: 14px auto;\" /></p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0188-95322C1F",
    "answer": "B",
    "fingerprint": "d5a036ca484a33f470de293919f08456",
    "changes": {
      "prompt_html": "<p>The graph of a piecewise-linear function \\(f\\), for \\(-1\\le x\\le 4\\), is shown below. What is the value of \\(\\int_{-1}^{4} f(x)\\,dx\\)?</p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/e92ed6b5-f1e9-4f05-95de-40df0c433250.png\" alt=\"piecewise linear graph\" style=\"max-width: 420px; width: 100%; height: auto; display: block; margin: 14px auto;\" /></p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0189-30EF6737",
    "answer": "B",
    "fingerprint": "428d6e8ec09cbbe49f87289ed90fc4ab",
    "changes": {
      "prompt_html": "<p>The graph of \\(f'\\), the derivative of the function \\(f\\), is shown below. Which of the following statements is true about \\(f\\)?</p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/47a484eb-f903-4c63-814a-f994b0f61b98.png\" alt=\"graph of f prime\" style=\"max-width: 420px; width: 100%; height: auto; display: block; margin: 14px auto;\" /></p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0190-9815C101",
    "answer": "C",
    "fingerprint": "8f510c2ab3e1f392ef79bb763d84afee",
    "changes": {
      "prompt_html": "<p>The function \\(f\\) is defined on the closed interval \\([0,8]\\). The graph of its derivative \\(f'\\) is shown below.</p><p>The point \\((3,5)\\) is on the graph of \\(y=f(x)\\). An equation of the line tangent to the graph of \\(f\\) at \\((3,5)\\) is</p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/f9add539-6102-4f4e-b250-439fe4fe9fed.png\" alt=\"graph of derivative f prime\" style=\"max-width: 520px; width: 100%; height: auto; display: block; margin: 14px auto;\" /></p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0202-774452CF",
    "answer": "D",
    "fingerprint": "78bcf7765f74f6f7e9882a019e49835a",
    "changes": {
      "solution_html": "<p>Compare the two heights at the same \\(x\\). Subtracting the height of the line from that of the curve gives</p><p>\\[(3x^2+2)-(5x-6)=3x^2-5x+8.\\]</p><p>Completing the square gives</p><p>\\[3\\left(x-\\frac56\\right)^2+\\frac{71}{12}.\\]</p><p>This is always positive, so the curve is always above the line. The square vanishes at \\(x=\\frac56\\), giving a minimum vertical distance of \\(\\frac{71}{12}\\), option D.</p><p><img src=\"https://apps.thrivingscholars.com/images/question-bank/20261211/vertical-distance.png\" alt=\"A vertical segment of length 71/12 joins the line to the parabola at x = 5/6.\" width=\"520\"></p>",
      "nice_tip_html": "<p>Points on the same vertical line have the same \\(x\\)-coordinate. Write the difference between their heights as a quadratic.</p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0219-6D09B1DE",
    "answer": "A",
    "fingerprint": "66b933d5cd09d679557aa169057a75b3",
    "changes": {
      "prompt_html": "<p>The function \\(f\\) is defined on the closed interval \\([0,8]\\). The graph of its derivative \\(f'\\) is shown below.</p><p>At what value of \\(x\\) does the absolute minimum of \\(f\\) occur?</p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/f9add539-6102-4f4e-b250-439fe4fe9fed.png\" alt=\"graph of derivative f prime\" style=\"max-width: 520px; width: 100%; height: auto; display: block; margin: 14px auto;\" /></p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0221-CA1EF48B",
    "answer": "D",
    "fingerprint": "37fda9496f33d4234f0fef4c2574edbc",
    "changes": {
      "prompt_html": "<p>The graph of a twice-differentiable function \\(f\\) is shown below. Which of the following is true?</p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/5c4701cb-5c66-492f-aaef-d5f574add017.png\" alt=\"graph of f\" style=\"max-width: 420px; width: 100%; height: auto; display: block; margin: 14px auto;\" /></p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0222-6FD42B15",
    "answer": "C",
    "fingerprint": "8535795a0c1fa5cd298bff2eab4bdc5f",
    "changes": {
      "page_assets": []
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0223-09A1D4C3",
    "answer": "B",
    "fingerprint": "97ff9168397245352e38ca28eaf67a91",
    "changes": {
      "prompt_html": "<p>The sketch below shows \\(y=f^{\\prime}(x)\\), the derivative of \\(f\\). If \\(f(0)=0\\), which of the following statements must be true?</p><p><img src=\"https://apps.thrivingscholars.com/images/question-bank/20261211/derivative.png\" alt=\"The graph of the derivative is positive from 0 to 1 and from 1 to 2. It touches the axis at 1, crosses at 2 and is negative from 2 to 3.\" width=\"460\"></p><p>I. \\(f(0)&gt;f(1)\\)<br>II. \\(f(2)&gt;f(1)\\)<br>III. \\(f(1)&gt;f(3)\\)</p>",
      "solution_html": "<p>The derivative is positive on both \\((0,1)\\) and \\((1,2)\\). Hence \\(f(0)&lt;f(1)&lt;f(2)\\). A horizontal tangent at \\(x=1\\) does not change the direction of increase. Statement I is false and II is true.</p><p>From \\(2\\) to \\(3\\), \\(f\\) decreases. For III to hold, that decrease would have to exceed the entire increase from \\(1\\) to \\(2\\). The sketch allows a much smaller negative area after \\(2\\), so III need not hold.</p><p>Only statement II must be true. The answer is B.</p>",
      "nice_tip_html": "<p>The curve shows \\(f^{\\prime}\\). Read its sign on each interval to decide where \\(f\\) increases and decreases.</p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0224-F8ACEA81",
    "answer": "A",
    "fingerprint": "a5a2651722e9142ed6ad148dce41ad1b",
    "changes": {
      "prompt_html": "<p>The graph of \\(f'\\), the derivative of \\(f\\), is shown below. Which of the following describes all relative extrema of \\(f\\) on the open interval \\((a,b)\\)?</p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/0f204051-717c-454c-9d62-3c1ccc4c511c.png\" alt=\"graph of f prime\" style=\"max-width: 420px; width: 100%; height: auto; display: block; margin: 14px auto;\" /></p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0225-35631F99",
    "answer": "A",
    "fingerprint": "210f3d1974f869b68e179661da5d0282",
    "changes": {
      "prompt_html": "<p>The graph of \\(f\\) is shown below. Which of the following could be the graph of the derivative of \\(f\\)?</p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/80f77394-3740-4507-9fb2-0a007f31c444.png\" alt=\"graph of f\" style=\"max-width: 420px; width: 100%; height: auto; display: block; margin: 14px auto;\" /></p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0226-4331517B",
    "answer": "E",
    "fingerprint": "cdd9305fd9d273397a0c68905ccc16f9",
    "changes": {
      "prompt_html": "<p>Let \\(f(x)=\\int_z^x h(t)\\,dt\\), where \\(h\\) has the graph shown below. Which of the following could be the graph of \\(f\\)?</p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/44ca802c-8e21-4d77-a4ca-1cc0f0bc7e65.png\" alt=\"graph of h\" style=\"max-width: 420px; width: 100%; height: auto; display: block; margin: 14px auto;\" /></p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0297-0D6863C9",
    "answer": "D",
    "fingerprint": "7e9f733a814031baa1a61df498a04860",
    "changes": {
      "prompt_html": "<p>The graphs of \\(f(x)\\) and \\(g(x)\\) are shown below.</p><p>Choose from the options below the correct relation between \\(g(x)\\) and \\(f(x)\\). </p><p>First (top) graph: \\(y=f(x)\\)<br>Second (bottom) graph: \\(y=g(x)\\)</p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/55e00bea-991d-4201-989e-38b5c458a353.png\" alt=\"question image 1\" style=\"max-width:100%; height:auto;\" /></p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/c310122d-9f8b-484e-ae9b-17bb57428694.png\" alt=\"question image 2\" style=\"max-width:100%; height:auto;\" /></p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0298-715AEE5D",
    "answer": "C",
    "fingerprint": "6a22c952214a411c0c1bc47269204723",
    "changes": {
      "prompt_html": "<p>The graphs of \\(f(x)\\) and \\(g(x)\\) are shown below. Choose from the options below the correct relation between \\(g(x)\\) and \\(f(x)\\). </p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/04046ee6-424a-4c86-96e8-00182afcc769.png\" alt=\"question image 1\" style=\"max-width:100%; height:auto;\" /></p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/ee3698ed-1d5b-4a43-abd3-b884b94de9a7.png\" alt=\"question image 2\" style=\"max-width:100%; height:auto;\" /></p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0299-805778BB",
    "answer": "B",
    "fingerprint": "02056505adc1746d9ac5e455b78d30ed",
    "changes": {
      "prompt_html": "<p>The graphs of \\(f(x)\\) and \\(g(x)\\) are shown below. The first graph is labeled \\(y=f(x)\\) and the second graph is labeled \\(y=g(x)\\).</p><p>Choose from the options below the correct relation between \\(g(x)\\) and \\(f(x)\\). </p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/05918ece-2d60-4446-ac37-6a06fd640b82.png\" alt=\"question image 1\" style=\"max-width:100%; height:auto;\" /></p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/1d78551a-cdd8-4080-9413-13438d3f975c.png\" alt=\"question image 2\" style=\"max-width:100%; height:auto;\" /></p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0301-297ECC12",
    "answer": "D",
    "fingerprint": "298256f48fe1875db61f05adb8e5e4bf",
    "changes": {
      "prompt_html": "<p>The graph of the quadratic function \\(f(x)=ax^2+bx+c\\) is shown below.</p><p>Which of the following statements must be true? </p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/6fdc1490-80be-4a82-a1cd-6b7b92b9c762.png\" alt=\"question image 1\" style=\"max-width:100%; height:auto;\" /></p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0302-92D08980",
    "answer": "C",
    "fingerprint": "8e496991fe0030f608f9cd9d648c6246",
    "changes": {
      "prompt_html": "<p>The graph of the quadratic function \\(f(x)=ax^2+bx+c\\) is shown below. Choose the correct statement from the options below. </p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/6f10a8d3-478f-41e4-b43d-f01ca20f5510.png\" alt=\"question image 1\" style=\"max-width:100%; height:auto;\" /></p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0303-C6A87BC8",
    "answer": "A",
    "fingerprint": "4c7cc2644959f7fec1fe5f4dc6fc33fe",
    "changes": {
      "prompt_html": "<p>Which graph represents \\(f(x)=x^2-12x+20\\)?</p>",
      "options": [
        {
          "html": "<p><img src=\"https://apps.thrivingscholars.com/images/question-bank/20261211/quadratic-a.png\" alt=\"Upward-opening parabola with x-intercepts 2 and 10 and y-intercept 20.\"></p>",
          "label": "A",
          "assets": null
        },
        {
          "html": "<p><img src=\"https://apps.thrivingscholars.com/images/question-bank/20261211/quadratic-b.png\" alt=\"Downward-opening parabola with x-intercepts −2 and 10 and y-intercept 20.\"></p>",
          "label": "B",
          "assets": null
        },
        {
          "html": "<p><img src=\"https://apps.thrivingscholars.com/images/question-bank/20261211/quadratic-c.png\" alt=\"Upward-opening parabola with x-intercepts −10 and −2 and y-intercept 20.\"></p>",
          "label": "C",
          "assets": null
        },
        {
          "html": "<p><img src=\"https://apps.thrivingscholars.com/images/question-bank/20261211/quadratic-d.png\" alt=\"Upward-opening parabola with x-intercepts −2 and 10 and y-intercept −20.\"></p>",
          "label": "D"
        }
      ],
      "page_assets": [],
      "solution_html": "<p>Since \\(2+10=12\\) and \\(2\\times10=20\\), we can factorise the expression as</p><p>\\[f(x)=(x-2)(x-10).\\]</p><p>The curve crosses the \\(x\\)-axis at \\(2\\) and \\(10\\). It opens upwards and crosses the \\(y\\)-axis at \\(20\\). Only graph A has all three features.</p>",
      "nice_tip_html": "<p>Check which way the parabola opens. Then factorise the quadratic to locate both crossings of the \\(x\\)-axis.</p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0305-695B8D3A",
    "answer": "C",
    "fingerprint": "47ac4da4334de88c370c92504c47db1f",
    "changes": {
      "prompt_html": "<p>\\( y = f(x) \\)</p><p>Which one is the correct expression that corresponds to the graph of \\( f(x) \\) shown below? </p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/3912d50c-e984-40f4-b9dd-40d4df35a084.png\" alt=\"question image 1\" style=\"max-width:100%; height:auto;\" /></p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0325-76AD2398",
    "answer": "C",
    "fingerprint": "c6cc60c3eae354a1f1299336a7931f05",
    "changes": {
      "prompt_html": "<p>The diagram shows the graph of \\(y=f(x)\\).</p><p><img src=\"https://apps.thrivingscholars.com/images/question-bank/20261211/transform-reference.png\" alt=\"Vertical asymptote at x = 1. The left branch has a minimum at the origin and the right branch has a maximum at (2, −4).\" width=\"470\"></p><p>Which graph represents \\(y=-f(-x)\\)?</p>",
      "options": [
        {
          "html": "<p><img src=\"https://apps.thrivingscholars.com/images/question-bank/20261211/transform-a.png\" alt=\"Vertical asymptote at x = −1. The left branch has a maximum at (−2, −4) and the right branch has a minimum at the origin.\"></p>",
          "label": "A"
        },
        {
          "html": "<p><img src=\"https://apps.thrivingscholars.com/images/question-bank/20261211/transform-b.png\" alt=\"Vertical asymptote at x = 1. The left branch has a maximum at the origin and the right branch has a minimum at (2, 4).\"></p>",
          "label": "B"
        },
        {
          "html": "<p><img src=\"https://apps.thrivingscholars.com/images/question-bank/20261211/transform-c.png\" alt=\"Vertical asymptote at x = −1. The left branch has a minimum at (−2, 4) and the right branch has a maximum at the origin.\"></p>",
          "label": "C"
        },
        {
          "html": "<p><img src=\"https://apps.thrivingscholars.com/images/question-bank/20261211/transform-d.png\" alt=\"Vertical asymptote at x = 1. The left branch has a minimum at the origin and the right branch has a minimum at (2, 4).\"></p>",
          "label": "D"
        },
        {
          "html": "<p><img src=\"https://apps.thrivingscholars.com/images/question-bank/20261211/transform-e.png\" alt=\"Vertical asymptote at x = −1. The left branch has a maximum at (−2, −4) and the right branch has a maximum at the origin.\"></p>",
          "label": "E"
        }
      ],
      "solution_html": "<p>Replacing \\(x\\) with \\(-x\\) reflects the graph in the \\(y\\)-axis. Negating the output then reflects it in the \\(x\\)-axis. Together these reflections give a half-turn about the origin.</p><p>Each point \\((x,y)\\) moves to \\((-x,-y)\\). The maximum at \\((2,-4)\\) becomes a minimum at \\((-2,4)\\). The minimum at the origin becomes a maximum, and the vertical asymptote moves to \\(x=-1\\). This is graph C.</p>",
      "nice_tip_html": "<p>Track a turning point away from the origin. Consider the effect of each minus sign on its coordinates.</p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-P1-0815-E3A98B58",
    "answer": "D",
    "fingerprint": "04e947dd1f2a8a82686b6545a1508d46",
    "changes": {
      "solution_html": "<p><strong>Is P sufficient?</strong> Take \\(f(x)=x^4-x^2=x^2(x-1)(x+1)\\). Its three distinct real zeros are \\(-1,0,1\\). But</p><p>\\[f^{\\prime}(x)=2x(2x^2-1)\\]</p><p>has three distinct zeros, at \\(0\\) and \\(\\pm1/\\sqrt{2}\\). The sketch marks these three stationary points. P holds and Q fails.</p><p><img src=\"https://apps.thrivingscholars.com/images/question-bank/20261211/stationary-points.png\" alt=\"The quartic crosses at −1 and 1 and touches the axis at 0. It has two minima and a maximum at 0.\" width=\"520\"></p><p><strong>Is P necessary?</strong> Now take \\(f(x)=(x-1)^2(x+2)\\). It has only two distinct real zeros, \\(1\\) and \\(-2\\), but \\(f^{\\prime}(x)=3(x^2-1)\\) vanishes at exactly two values, \\(-1\\) and \\(1\\). Q holds and P fails.</p><p>Therefore P is neither necessary nor sufficient for Q. The answer is D.</p>",
      "nice_tip_html": "<p>Try a polynomial with a repeated root. Count distinct zeros of the polynomial and of its derivative separately.</p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "ESAT-PHY-0236",
    "answer": "E",
    "fingerprint": "5aca03156cf71e61590fbd78dc5aca94",
    "changes": {
      "solution_html": "<p>Plot the momentum values given in the question. The straight line has constant gradient, which gives the resultant force.</p><p><img src=\"https://apps.thrivingscholars.com/images/question-bank/20261211/momentum-time.png\" alt=\"Momentum rises uniformly from zero to 12 million kilogram metres per second in 4 seconds.\" width=\"500\"></p><p>\\[F_{\\mathrm{net}}=\\frac{\\Delta p}{\\Delta t}=\\frac{12\\times10^6}{4.0}\\,\\mathrm{N}.\\]</p><p>So the resultant force is \\(3.0\\times10^6\\,\\mathrm{N}\\). The motors must also overcome friction. Adding \\(1.8\\times10^7\\,\\mathrm{N}\\) gives a driving force of \\(2.1\\times10^7\\,\\mathrm{N}\\), option E.</p>",
      "nice_tip_html": "<p>First find the change in momentum per second. How does the opposing friction force affect the force the motors must supply?</p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "TMUA-TS-A-P1-Q17",
    "answer": "D",
    "fingerprint": "c528f7cc2dd4af0007bcd4af41ea5c2e",
    "changes": {
      "page_assets": []
    }
  },
  {
    "bank": "ESAT",
    "qid": "TMUA-TS-A-P2-Q09",
    "answer": "A",
    "fingerprint": "b10eb2b94bfb76bea60b067d23b50019",
    "changes": {
      "page_assets": []
    }
  },
  {
    "bank": "ESAT",
    "qid": "TMUA-TS-A-P2-Q10",
    "answer": "G",
    "fingerprint": "8053eb013486f755915b7a458e32163c",
    "changes": {
      "page_assets": []
    }
  },
  {
    "bank": "ESAT",
    "qid": "TMUA-TS-A-P2-Q11",
    "answer": "A",
    "fingerprint": "f2ef13f73d016f13753a21e44c004d3f",
    "changes": {
      "page_assets": []
    }
  },
  {
    "bank": "ESAT",
    "qid": "TMUA-TS-A-P2-Q15",
    "answer": "C",
    "fingerprint": "9f3a2f64720da6e3de7f919eb469ba88",
    "changes": {
      "solution_html": "<p>Unfold faces \\(OAB\\) and \\(ABC\\) about their common edge \\(AB\\). The shortest route across these faces is the straight segment \\(XY\\) in the net.</p><p><img src=\"https://apps.thrivingscholars.com/images/question-bank/20261211/tetrahedron-net.png\" alt=\"Equilateral triangles OAB and ABC on opposite sides of AB. X is midway along OA. Y and Z are 3 and 6 metres from B on BC. Segment XY crosses AB.\" width=\"345\"></p><p>Let \\(Z\\) be the midpoint of \\(BC\\). Then \\(ZY=3\\). The unfolded faces form a rhombus, so the segment \\(XZ\\) joining midpoints of opposite sides is parallel and equal to \\(AC\\). Thus \\(XZ=12\\) and \\(\\angle XZY=60^\\circ\\).</p><p>By the cosine rule,</p><p>\\[XY^2=12^2+3^2-2(12)(3)\\cos60^\\circ=117.\\]</p><p>Any route must cross one of \\(AB,OB,AC,OC\\). At that crossing, the parts on either side can be straightened within the two adjacent faces. Crossing \\(OB\\) gives the same minimum by symmetry. For \\(AC\\) or \\(OC\\), the corresponding angle at \\(Z\\) is \\(120^\\circ\\), giving \\(XY^2=144+9+36=189\\), which is larger.</p><p>The shortest distance is therefore \\(\\sqrt{117}=3\\sqrt{13}\\) metres, option C.</p>",
      "nice_tip_html": "<p>Unfold two adjacent faces into a plane. Start with the faces that meet along \\(AB\\), then compare with a route across \\(AC\\).</p>"
    }
  },
  {
    "bank": "ESAT",
    "qid": "TMUA-TS-A-P2-Q20",
    "answer": "F",
    "fingerprint": "b47e81208aeff1152bd32cd9a6a4bfbb",
    "changes": {
      "page_assets": []
    }
  },
  {
    "bank": "ESAT",
    "qid": "TMUA-TS-B-P1-Q07",
    "answer": "A",
    "fingerprint": "0d5f16496913327c55d5bae3e1194f6c",
    "changes": {
      "page_assets": []
    }
  },
  {
    "bank": "ESAT",
    "qid": "TMUA-TS-B-P1-Q14",
    "answer": "D",
    "fingerprint": "7291c9cd8733c87c6788305bada1610a",
    "changes": {
      "page_assets": []
    }
  },
  {
    "bank": "ESAT",
    "qid": "TMUA-TS-B-P1-Q15",
    "answer": "E",
    "fingerprint": "2604ce51a2184cbcf37bfdb22494f0c4",
    "changes": {
      "page_assets": []
    }
  },
  {
    "bank": "ESAT",
    "qid": "TMUA-TS-B-P2-Q19",
    "answer": "E",
    "fingerprint": "7f0611a101e4798283f9f30fadf3ef96",
    "changes": {
      "page_assets": []
    }
  },
  {
    "bank": "ESAT",
    "qid": "TMUA-TS-C-P1-Q07",
    "answer": "C",
    "fingerprint": "b7617ac03ba6a261b7058a60b5b08ba2",
    "changes": {
      "page_assets": []
    }
  },
  {
    "bank": "ESAT",
    "qid": "TMUA-TS-C-P2-Q18",
    "answer": "C",
    "fingerprint": "b3172757d0af4030196b29fd0740aec0",
    "changes": {
      "page_assets": []
    }
  },
  {
    "bank": "ESAT",
    "qid": "TMUA-TS-D-P1-Q19",
    "answer": "D",
    "fingerprint": "593ec2f7f01fda42d9e77d3bdd4aa0da",
    "changes": {
      "page_assets": []
    }
  },
  {
    "bank": "ESAT",
    "qid": "TMUA-TS-D-P2-Q04",
    "answer": "B",
    "fingerprint": "3c85f82d93b629adafb851178420c222",
    "changes": {
      "page_assets": []
    }
  },
  {
    "bank": "TMUA",
    "qid": "TMUA-P1-0186-A3F48611",
    "answer": "D",
    "fingerprint": "656ec999a6a571707d398e066230762d",
    "changes": {
      "prompt_html": "<p>The graph of \\(f\\) is shown below. If \\(\\int_{1}^{3} f(x)\\,dx = 2.3\\) and \\(F'(x)=f(x)\\), then \\(F(3)-F(0)=\\)</p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/f43c1790-89be-4da1-8d20-a3bafb14f775.png\" alt=\"graph of f\" style=\"max-width: 420px; width: 100%; height: auto; display: block; margin: 14px auto;\" /></p>"
    }
  },
  {
    "bank": "TMUA",
    "qid": "TMUA-P1-0187-D1214171",
    "answer": "A",
    "fingerprint": "b2e71a3c44493c50fb02558a685dfef7",
    "changes": {
      "prompt_html": "<p>The graphs of the derivatives of the functions \\(f\\), \\(g\\), and \\(h\\) are shown below. Which of the functions \\(f\\), \\(g\\), or \\(h\\) have a relative maximum on the open interval \\(a&lt;x&lt;b\\)?</p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/c9a7b4c2-db0f-429e-a0b1-9766cb9e775a.png\" alt=\"graphs of derivatives\" style=\"max-width: 620px; width: 100%; height: auto; display: block; margin: 14px auto;\" /></p>"
    }
  },
  {
    "bank": "TMUA",
    "qid": "TMUA-P1-0188-95322C1F",
    "answer": "B",
    "fingerprint": "7391a9160458c61c4d33f36793bf3c18",
    "changes": {
      "prompt_html": "<p>The graph of a piecewise-linear function \\(f\\), for \\(-1\\le x\\le 4\\), is shown below. What is the value of \\(\\int_{-1}^{4} f(x)\\,dx\\)?</p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/e92ed6b5-f1e9-4f05-95de-40df0c433250.png\" alt=\"piecewise linear graph\" style=\"max-width: 420px; width: 100%; height: auto; display: block; margin: 14px auto;\" /></p>"
    }
  },
  {
    "bank": "TMUA",
    "qid": "TMUA-P1-0189-30EF6737",
    "answer": "B",
    "fingerprint": "32035263586d003784cfca66ca9338f9",
    "changes": {
      "prompt_html": "<p>The graph of \\(f'\\), the derivative of the function \\(f\\), is shown below. Which of the following statements is true about \\(f\\)?</p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/47a484eb-f903-4c63-814a-f994b0f61b98.png\" alt=\"graph of f prime\" style=\"max-width: 420px; width: 100%; height: auto; display: block; margin: 14px auto;\" /></p>"
    }
  },
  {
    "bank": "TMUA",
    "qid": "TMUA-P1-0190-9815C101",
    "answer": "C",
    "fingerprint": "d4a330d7daaf7fc8e54c93693a2882d6",
    "changes": {
      "prompt_html": "<p>The function \\(f\\) is defined on the closed interval \\([0,8]\\). The graph of its derivative \\(f'\\) is shown below.</p><p>The point \\((3,5)\\) is on the graph of \\(y=f(x)\\). An equation of the line tangent to the graph of \\(f\\) at \\((3,5)\\) is</p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/f9add539-6102-4f4e-b250-439fe4fe9fed.png\" alt=\"graph of derivative f prime\" style=\"max-width: 520px; width: 100%; height: auto; display: block; margin: 14px auto;\" /></p>"
    }
  },
  {
    "bank": "TMUA",
    "qid": "TMUA-P1-0219-6D09B1DE",
    "answer": "A",
    "fingerprint": "967d05f512e33f49fb88cac65e0a05c5",
    "changes": {
      "prompt_html": "<p>The function \\(f\\) is defined on the closed interval \\([0,8]\\). The graph of its derivative \\(f'\\) is shown below.</p><p>At what value of \\(x\\) does the absolute minimum of \\(f\\) occur?</p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/f9add539-6102-4f4e-b250-439fe4fe9fed.png\" alt=\"graph of derivative f prime\" style=\"max-width: 520px; width: 100%; height: auto; display: block; margin: 14px auto;\" /></p>"
    }
  },
  {
    "bank": "TMUA",
    "qid": "TMUA-P1-0221-CA1EF48B",
    "answer": "D",
    "fingerprint": "049dcc2df33f14e09cd26903d7d09c3c",
    "changes": {
      "prompt_html": "<p>The graph of a twice-differentiable function \\(f\\) is shown below. Which of the following is true?</p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/5c4701cb-5c66-492f-aaef-d5f574add017.png\" alt=\"graph of f\" style=\"max-width: 420px; width: 100%; height: auto; display: block; margin: 14px auto;\" /></p>"
    }
  },
  {
    "bank": "TMUA",
    "qid": "TMUA-P1-0223-09A1D4C3",
    "answer": "B",
    "fingerprint": "4240ba2c5869f705063a89a59cf85e05",
    "changes": {
      "prompt_html": "<p>The sketch below shows \\(y=f^{\\prime}(x)\\), the derivative of \\(f\\). If \\(f(0)=0\\), which of the following statements must be true?</p><p><img src=\"https://apps.thrivingscholars.com/images/question-bank/20261211/derivative.png\" alt=\"The graph of the derivative is positive from 0 to 1 and from 1 to 2. It touches the axis at 1, crosses at 2 and is negative from 2 to 3.\" width=\"460\"></p><p>I. \\(f(0)&gt;f(1)\\)<br>II. \\(f(2)&gt;f(1)\\)<br>III. \\(f(1)&gt;f(3)\\)</p>",
      "solution_html": "<p>The derivative is positive on both \\((0,1)\\) and \\((1,2)\\). Hence \\(f(0)&lt;f(1)&lt;f(2)\\). A horizontal tangent at \\(x=1\\) does not change the direction of increase. Statement I is false and II is true.</p><p>From \\(2\\) to \\(3\\), \\(f\\) decreases. For III to hold, that decrease would have to exceed the entire increase from \\(1\\) to \\(2\\). The sketch allows a much smaller negative area after \\(2\\), so III need not hold.</p><p>Only statement II must be true. The answer is B.</p>",
      "nice_tip_html": "<p>The curve shows \\(f^{\\prime}\\). Read its sign on each interval to decide where \\(f\\) increases and decreases.</p>"
    }
  },
  {
    "bank": "TMUA",
    "qid": "TMUA-P1-0225-35631F99",
    "answer": "A",
    "fingerprint": "cafa51e38c186127d975aaa445dbbe69",
    "changes": {
      "prompt_html": "<p>The graph of \\(f\\) is shown below. Which of the following could be the graph of the derivative of \\(f\\)?</p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/80f77394-3740-4507-9fb2-0a007f31c444.png\" alt=\"graph of f\" style=\"max-width: 420px; width: 100%; height: auto; display: block; margin: 14px auto;\" /></p>"
    }
  },
  {
    "bank": "TMUA",
    "qid": "TMUA-P1-0297-0D6863C9",
    "answer": "D",
    "fingerprint": "71312027d542962960f71d712eb76c71",
    "changes": {
      "prompt_html": "<p>The graphs of \\(f(x)\\) and \\(g(x)\\) are shown below.</p><p>Choose from the options below the correct relation between \\(g(x)\\) and \\(f(x)\\). </p><p>First (top) graph: \\(y=f(x)\\)<br>Second (bottom) graph: \\(y=g(x)\\)</p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/55e00bea-991d-4201-989e-38b5c458a353.png\" alt=\"question image 1\" style=\"max-width:100%; height:auto;\" /></p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/c310122d-9f8b-484e-ae9b-17bb57428694.png\" alt=\"question image 2\" style=\"max-width:100%; height:auto;\" /></p>"
    }
  },
  {
    "bank": "TMUA",
    "qid": "TMUA-P1-0298-715AEE5D",
    "answer": "C",
    "fingerprint": "7dc5c6447d8c7a9abcccedd37f6c768e",
    "changes": {
      "prompt_html": "<p>The graphs of \\(f(x)\\) and \\(g(x)\\) are shown below. Choose from the options below the correct relation between \\(g(x)\\) and \\(f(x)\\). </p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/04046ee6-424a-4c86-96e8-00182afcc769.png\" alt=\"question image 1\" style=\"max-width:100%; height:auto;\" /></p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/ee3698ed-1d5b-4a43-abd3-b884b94de9a7.png\" alt=\"question image 2\" style=\"max-width:100%; height:auto;\" /></p>"
    }
  },
  {
    "bank": "TMUA",
    "qid": "TMUA-P1-0299-805778BB",
    "answer": "B",
    "fingerprint": "6417231f200ceec531f560ebbaa35eb9",
    "changes": {
      "prompt_html": "<p>The graphs of \\(f(x)\\) and \\(g(x)\\) are shown below. The first graph is labeled \\(y=f(x)\\) and the second graph is labeled \\(y=g(x)\\).</p><p>Choose from the options below the correct relation between \\(g(x)\\) and \\(f(x)\\). </p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/05918ece-2d60-4446-ac37-6a06fd640b82.png\" alt=\"question image 1\" style=\"max-width:100%; height:auto;\" /></p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/1d78551a-cdd8-4080-9413-13438d3f975c.png\" alt=\"question image 2\" style=\"max-width:100%; height:auto;\" /></p>"
    }
  },
  {
    "bank": "TMUA",
    "qid": "TMUA-P1-0301-297ECC12",
    "answer": "D",
    "fingerprint": "3dee7eeee435050d776906ea07ca0b60",
    "changes": {
      "prompt_html": "<p>The graph of the quadratic function \\(f(x)=ax^2+bx+c\\) is shown below.</p><p>Which of the following statements must be true? </p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/6fdc1490-80be-4a82-a1cd-6b7b92b9c762.png\" alt=\"question image 1\" style=\"max-width:100%; height:auto;\" /></p>"
    }
  },
  {
    "bank": "TMUA",
    "qid": "TMUA-P1-0302-92D08980",
    "answer": "C",
    "fingerprint": "a556b3aadae5ec623d511a0be4a4eaac",
    "changes": {
      "prompt_html": "<p>The graph of the quadratic function \\(f(x)=ax^2+bx+c\\) is shown below. Choose the correct statement from the options below. </p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/6f10a8d3-478f-41e4-b43d-f01ca20f5510.png\" alt=\"question image 1\" style=\"max-width:100%; height:auto;\" /></p>"
    }
  },
  {
    "bank": "TMUA",
    "qid": "TMUA-P1-0303-C6A87BC8",
    "answer": "A",
    "fingerprint": "12a639292ea7c692d27164bb28cf710e",
    "changes": {
      "prompt_html": "<p>Which graph represents \\(f(x)=x^2-12x+20\\)?</p>",
      "options": [
        {
          "html": "<p><img src=\"https://apps.thrivingscholars.com/images/question-bank/20261211/quadratic-a.png\" alt=\"Upward-opening parabola with x-intercepts 2 and 10 and y-intercept 20.\"></p>",
          "label": "A",
          "assets": null
        },
        {
          "html": "<p><img src=\"https://apps.thrivingscholars.com/images/question-bank/20261211/quadratic-b.png\" alt=\"Downward-opening parabola with x-intercepts −2 and 10 and y-intercept 20.\"></p>",
          "label": "B",
          "assets": null
        },
        {
          "html": "<p><img src=\"https://apps.thrivingscholars.com/images/question-bank/20261211/quadratic-c.png\" alt=\"Upward-opening parabola with x-intercepts −10 and −2 and y-intercept 20.\"></p>",
          "label": "C",
          "assets": null
        },
        {
          "html": "<p><img src=\"https://apps.thrivingscholars.com/images/question-bank/20261211/quadratic-d.png\" alt=\"Upward-opening parabola with x-intercepts −2 and 10 and y-intercept −20.\"></p>",
          "label": "D"
        }
      ],
      "page_assets": [],
      "solution_html": "<p>Since \\(2+10=12\\) and \\(2\\times10=20\\), we can factorise the expression as</p><p>\\[f(x)=(x-2)(x-10).\\]</p><p>The curve crosses the \\(x\\)-axis at \\(2\\) and \\(10\\). It opens upwards and crosses the \\(y\\)-axis at \\(20\\). Only graph A has all three features.</p>",
      "nice_tip_html": "<p>Check which way the parabola opens. Then factorise the quadratic to locate both crossings of the \\(x\\)-axis.</p>"
    }
  },
  {
    "bank": "TMUA",
    "qid": "TMUA-P1-0305-695B8D3A",
    "answer": "C",
    "fingerprint": "ec918d1ef2f82a81aa6243ee93f531c4",
    "changes": {
      "prompt_html": "<p>\\( y = f(x) \\)</p><p>Which one is the correct expression that corresponds to the graph of \\( f(x) \\) shown below? </p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/3912d50c-e984-40f4-b9dd-40d4df35a084.png\" alt=\"question image 1\" style=\"max-width:100%; height:auto;\" /></p>"
    }
  }
]$records$::jsonb;
  item jsonb;
  patch jsonb;
  original jsonb;
  bank_table text;
  target_qid text;
  digest_before text;
  archive_key constant text := '20261211-question-diagrams';
BEGIN
  IF (SELECT count(DISTINCT v->>'qid') FROM jsonb_array_elements(batch) v WHERE v->>'bank'='ESAT') <> 37
     OR (SELECT count(DISTINCT v->>'qid') FROM jsonb_array_elements(batch) v WHERE v->>'bank'='TMUA') <> 16
     OR jsonb_array_length(batch) <> 53 THEN
    RAISE EXCEPTION 'Unexpected diagram correction manifest';
  END IF;

  FOR item IN SELECT v FROM jsonb_array_elements(batch) v ORDER BY v->>'bank', v->>'qid' LOOP
    target_qid := item->>'qid';
    patch := item->'changes';
    IF patch - ARRAY['prompt_html','options','solution_html','nice_tip_html','page_assets'] <> '{}'::jsonb THEN
      RAISE EXCEPTION 'Unsupported edit for %', target_qid;
    END IF;
    IF item->>'bank'='ESAT' THEN
      bank_table := 'esat_qb_questions';
      SELECT to_jsonb(q), md5(row(q.prompt_html,q.options,q.answer,q.solution_html,q.nice_tip_html,q.page_assets)::text)
        INTO STRICT original, digest_before FROM public.esat_qb_questions q
        WHERE q.qid=target_qid AND q.is_active FOR UPDATE;
    ELSE
      bank_table := 'tmua_qb_questions';
      SELECT to_jsonb(q), md5(row(q.prompt_html,q.options,q.answer,q.solution_html,q.nice_tip_html,q.page_assets)::text)
        INTO STRICT original, digest_before FROM public.tmua_qb_questions q
        WHERE q.qid=target_qid AND q.is_active FOR UPDATE;
    END IF;

    IF original->>'answer' IS DISTINCT FROM item->>'answer'
       OR jsonb_typeof(original->'source_json') IS DISTINCT FROM 'object'
       OR (jsonb_typeof(original->'raw_json')='object'
           AND jsonb_typeof(original #> '{raw_json,source_json}') IS DISTINCT FROM 'object')
       OR (patch ? 'options' AND
           jsonb_path_query_array(patch, '$.options[*].label') IS DISTINCT FROM
           jsonb_path_query_array(original, '$.options[*].label')) THEN
      RAISE EXCEPTION 'Key, labels or source format changed for %', target_qid;
    END IF;

    -- Compare entire values, including empty arrays, instead of JSON containment.
    IF NOT EXISTS (SELECT 1 FROM jsonb_each(patch) e WHERE original->e.key IS DISTINCT FROM e.value) THEN
      IF EXISTS (SELECT 1 FROM jsonb_each(patch) e WHERE original->'source_json'->e.key IS DISTINCT FROM e.value
                 OR (jsonb_typeof(original->'raw_json')='object' AND
                    (original->'raw_json'->e.key IS DISTINCT FROM e.value OR
                     original #> '{raw_json,source_json}' -> e.key IS DISTINCT FROM e.value))) THEN
        RAISE EXCEPTION 'Partially updated source for %', target_qid;
      END IF;
      CONTINUE;
    END IF;
    IF digest_before IS DISTINCT FROM item->>'fingerprint' THEN
      RAISE EXCEPTION 'Content changed since review for %', target_qid;
    END IF;
    INSERT INTO public._question_fix_backups(fix_key, table_name, qid, row_data)
      VALUES (archive_key, bank_table, target_qid, original);

    IF item->>'bank'='ESAT' THEN
      UPDATE public.esat_qb_questions
        SET prompt_html=coalesce(patch->>'prompt_html', prompt_html),
            options=coalesce(patch->'options', options),
            solution_html=coalesce(patch->>'solution_html', solution_html),
            nice_tip_html=coalesce(patch->>'nice_tip_html', nice_tip_html),
            page_assets=coalesce(patch->'page_assets', page_assets),
            source_json=source_json || patch,
            raw_json=CASE WHEN jsonb_typeof(raw_json)='object' THEN
               raw_json || patch || jsonb_build_object('source_json',(raw_json->'source_json') || patch)
               ELSE raw_json END
        WHERE qid=target_qid;
    ELSE
      UPDATE public.tmua_qb_questions
        SET prompt_html=coalesce(patch->>'prompt_html', prompt_html),
            options=coalesce(patch->'options', options),
            solution_html=coalesce(patch->>'solution_html', solution_html),
            nice_tip_html=coalesce(patch->>'nice_tip_html', nice_tip_html),
            page_assets=coalesce(patch->'page_assets', page_assets),
            source_json=source_json || patch,
            updated_at=now()
        WHERE qid=target_qid;
    END IF;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Failed to update %', target_qid;
    END IF;
  END LOOP;
END;
$fix$;

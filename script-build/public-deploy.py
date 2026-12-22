"""Deploy the public editor independently of the account product. Run with the aws_oa Python environment."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import mimetypes
from pathlib import Path
import subprocess
import sys
import time

from botocore.exceptions import ClientError

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2] / 'aws_oa' / '_doc_page_deploy'))
from config_gen import aws_client_make, config_load

HOST = 'map-styles.public.mesospharo.link'
ZONE = 'mesospharo.link.'
STACK = 'map-styles-public'
REGION = 'us-east-1'


def outputs(cf):
    stack = cf.describe_stacks(StackName=STACK)['Stacks'][0]
    if stack['StackStatus'] not in ('CREATE_COMPLETE', 'UPDATE_COMPLETE'):
        raise RuntimeError(stack['StackStatus'])
    result = {o['OutputKey']: o['OutputValue'] for o in stack['Outputs']}
    if result['Host'] != HOST:
        raise RuntimeError('Unexpected site name')
    return result


def provision(cf, dns):
    zone, = [z for z in dns.list_hosted_zones_by_name(DNSName=ZONE)['HostedZones']
             if z['Name'] == ZONE and not z['Config']['PrivateZone']]
    args = dict(StackName=STACK, TemplateBody=(HERE / 'public-site.yaml').read_text(),
                Parameters=[dict(ParameterKey='Host', ParameterValue=HOST),
                            dict(ParameterKey='ZoneId', ParameterValue=zone['Id'].split('/')[-1])])
    try:
        cf.describe_stacks(StackName=STACK)
    except ClientError as error:
        if 'does not exist' not in error.response['Error']['Message']:
            raise
        cf.create_stack(**args, TimeoutInMinutes=40)
    else:
        try:
            cf.update_stack(**args)
        except ClientError as error:
            if 'No updates are to be performed' not in error.response['Error']['Message']:
                raise
    previous = None
    while True:
        state = cf.describe_stacks(StackName=STACK)['Stacks'][0]['StackStatus']
        if state != previous:
            print(state, flush=True)
            previous = state
        if state in ('UPDATE_COMPLETE', 'CREATE_COMPLETE'):
            return
        if 'ROLLBACK' in state or state.endswith('FAILED'):
            for event in cf.describe_stack_events(StackName=STACK)['StackEvents']:
                if event['ResourceStatus'].endswith('FAILED'):
                    print(event['LogicalResourceId'], event.get('ResourceStatusReason'))
            raise RuntimeError(state)
        time.sleep(10)


def publish(site, s3, root):
    root = root.resolve()
    index = root / 'index.html'
    files = sorted(path for path in (root / 'assets').rglob('*') if path.is_file())
    if not files or not index.is_file() or any(p.is_symlink() or root not in p.resolve().parents for p in files + [index]):
        raise ValueError('Expected a public build with index.html and assets/')
    subprocess.run(['node', str(HERE / 'public-check.mjs'), str(root)], check=True)

    def upload(path):
        body = path.read_bytes()
        key = path.relative_to(root).as_posix()
        content_type = mimetypes.guess_type(key)[0] or 'application/octet-stream'
        s3.put_object(Bucket=site['Bucket'], Key=key, Body=body, ContentType=content_type,
                      CacheControl='no-cache' if path == index else 'public, max-age=31536000, immutable')
    # Vite hashes asset names. Keep old chunks for open tabs and publish the entry point last.
    with ThreadPoolExecutor(max_workers=10) as pool:
        list(pool.map(upload, files))
    upload(index)
    print(f'{len(files)} assets and index.html at https://{HOST}/')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    actions = parser.add_mutually_exclusive_group(required=True)
    actions.add_argument('--provision', action='store_true')
    actions.add_argument('--publish', type=Path, metavar='PUBLIC_BUILD')
    args = parser.parse_args()
    config = config_load()
    cf = aws_client_make(config, 'cloudformation', REGION)
    if args.provision:
        provision(cf, aws_client_make(config, 'route53'))
    else:
        publish(outputs(cf), aws_client_make(config, 's3', REGION), args.publish)
